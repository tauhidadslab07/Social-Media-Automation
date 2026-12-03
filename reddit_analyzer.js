const fs = require('fs');
const path = require('path');

function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const SLOT_CONFIG = {
  google_ads: {
    slot: 'google_ads',
    label: 'Google Ads (Europe Local)',
    publishTimeBst: '3:00 PM BST',
    prepCutoffBst: '2:00 PM BST',
    subreddits: ['PPC', 'GoogleAds', 'smallbusiness', 'digital_marketing'],
    tagPill: 'EUROPE LOCAL • GOOGLE ADS',
    statusBadge: '1:1 DATA RECONCILED',
    keywords: ['google ads', 'pmax', 'performance max', 'search', 'local', 'cpc', 'shopping', 'europe', 'uk', 'germany', 'italy', 'france', 'spain', 'netherlands', 'eu', 'consent', 'gbp', 'leads', 'calls'],
    focusPrompt: 'Target LOCAL businesses in Europe (clinics, trades, restaurants, home services, local retail in UK, Germany, France, Italy, Spain, Netherlands, etc.) struggling with Google Ads (Search, Performance Max, Local Services Ads, wasted clicks, EU Consent Mode v2, low local calls/bookings).'
  },
  facebook_ads: {
    slot: 'facebook_ads',
    label: 'Facebook Ads (Europe Local)',
    publishTimeBst: '7:00 PM BST',
    prepCutoffBst: '6:00 PM BST',
    subreddits: ['FacebookAds', 'PPC', 'socialmedia', 'smallbusiness'],
    tagPill: 'EUROPE LOCAL • META ADS',
    statusBadge: '1:1 DATA RECONCILED',
    keywords: ['facebook', 'meta', 'instagram', 'advantage+', 'lead', 'local', 'roas', 'cpa', 'europe', 'uk', 'eu', 'dsa', 'creative', 'targeting', 'pixel', 'whatsapp'],
    focusPrompt: 'Target LOCAL businesses in Europe struggling with Facebook/Meta Ads (Advantage+ wasting budget outside service radius, low-quality instant lead forms, EU targeting/DSA rules, creative fatigue, or poor local bookings/messages).'
  },
  server_side: {
    slot: 'server_side',
    label: 'Server-Side Tracking & Meta CAPI',
    publishTimeBst: '1:00 AM BST',
    prepCutoffBst: '12:00 AM BST',
    subreddits: ['analytics', 'googletagmanager', 'FacebookAds', 'PPC', 'shopify'],
    tagPill: 'SERVER-SIDE • META CAPI',
    statusBadge: '1:1 DATA RECONCILED',
    keywords: ['server-side', 'server side', 'capi', 'conversion api', 'gtm', 'ga4', 'attribution', 'deduplication', 'event_id', 'emq', 'pixel', 'tracking', 'consent mode', 'itp', 'roas'],
    focusPrompt: 'Target ANY business (e-commerce, Shopify, SaaS, or local lead-gen) struggling with Server-Side Tracking, Meta Conversion API (CAPI), GA4 vs Ads Manager discrepancies, event_id deduplication, EMQ scores, Safari ITP cookie blocking, or Consent Mode v2.'
  }
};

async function fetchRedditPosts(subreddit, hoursBack = 24) {
  const afterSec = Math.floor(Date.now() / 1000) - hoursBack * 3600;
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(subreddit)}&limit=15&sort=desc&after=${afterSec}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'TauhidAdsLabAnalyzer/1.0' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.data || []).map(p => ({
      subreddit: p.subreddit || subreddit,
      title: p.title || '',
      selftext: (p.selftext || '').replace(/\s+/g, ' ').slice(0, 350),
      created_utc: p.created_utc,
      score: p.score || 0,
      num_comments: p.num_comments || 0,
      url: p.permalink ? `https://reddit.com${p.permalink}` : ''
    }));
  } catch (err) {
    console.warn(`[Reddit] Failed fetching r/${subreddit}:`, err.message);
    return [];
  }
}

function scorePost(post, keywords) {
  const text = `${post.title} ${post.selftext}`.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (text.includes(kw)) score += 3;
  }
  if (/europe|eu\b|uk\b|london|berlin|paris|italy|spain|germany|netherlands|gdpr|euro|€|£/.test(text)) {
    score += 6;
  }
  if (/local|service|clinic|dentist|restaurant|plumber|store|agency|lead|roas|cpa|tracking|capi/.test(text)) {
    score += 2;
  }
  score += Math.min(post.num_comments || 0, 10) * 0.2;
  return score;
}

async function gatherRedditDiscussions(slotKey) {
  const cfg = SLOT_CONFIG[slotKey];
  if (!cfg) throw new Error(`Unknown slot: ${slotKey}`);

  let results = (await Promise.all(cfg.subreddits.map(sub => fetchRedditPosts(sub, 24)))).flat();
  if (results.length < 4) {
    console.log(`[Reddit] Only ${results.length} posts in last 24h for ${slotKey}; expanding window to 72h.`);
    results = (await Promise.all(cfg.subreddits.map(sub => fetchRedditPosts(sub, 72)))).flat();
  }

  const filtered = results
    .filter(p => p.title && p.title.length > 12)
    .map(p => ({ ...p, relevance: scorePost(p, cfg.keywords) }))
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 10);

  return filtered;
}

function buildFallbackContent(slotKey, posts) {
  const cfg = SLOT_CONFIG[slotKey];
  const top = posts[0] || {
    subreddit: cfg.subreddits[0],
    title: cfg.label + ' Performance Leak'
  };

  if (slotKey === 'google_ads') {
    return {
      source_reddit_title: top.title,
      source_subreddit: `r/${top.subreddit}`,
      headline: 'EUROPEAN LOCAL ADS: STOP PAYING FOR EMPTY CLICKS',
      concept: 'Why local businesses across Europe bleed budget on Google Ads—and how to lock in high-intent calls.',
      caption: buildFormattedCaption({
        hook: '🚨 European Local Businesses: Your Google Ads budget is leaking on irrelevant clicks.',
        problemIntro: 'If your Google Ads dashboard shows healthy clicks — but your phone isn’t ringing with real local customers — your targeting and conversion signals are misaligned.',
        bullets: [
          '25-35% of local ad spend goes to out-of-area or low-intent searches.',
          'Smart Bidding optimizes for cheap form fills instead of qualified local bookings.',
          'Missing Consent Mode v2 & offline call tracking starves Google of real buyer signals.'
        ],
        costLines: [
          '€1,500–€3,000 wasted per €10k local ad spend',
          'Cost Per Lead jumps 25-40% higher than your local competitors',
          'Wrong city/radius clicks draining daily budgets before noon',
          'Broken EU Consent Mode v2 silently dropping conversion data'
        ],
        steps: [
          '1️⃣ Geo & Search Term Lock – tighten EU city/radius rules & block junk queries → instant spend protection',
          '2️⃣ Conversion Signal Audit – verify Google Ads Enhanced Conversions & Consent Mode v2 → real buyer optimization',
          '3️⃣ Call & Booking Attribution – track real phone calls & booked appointments back to keywords'
        ],
        hashtags: '#GoogleAds #EuropeBusiness #LocalMarketing #PPC #LeadGeneration #TauhidAdsLab #DigitalMarketing'
      })
    };
  }

  if (slotKey === 'facebook_ads') {
    return {
      source_reddit_title: top.title,
      source_subreddit: `r/${top.subreddit}`,
      headline: 'EUROPEAN META ADS: FIX JUNK LOCAL LEADS NOW',
      concept: 'Stop Advantage+ from burning your local budget on low-intent clicks—turn Meta Ads into booked appointments.',
      caption: buildFormattedCaption({
        hook: '🚨 European Local Businesses: Your Meta Ads are bringing clicks, not paying customers.',
        problemIntro: 'If you’re seeing cheap leads in Meta Ads Manager — but nobody answers your calls or shows up — your Advantage+ setup is chasing window-shoppers.',
        bullets: [
          '30-40% of local Meta leads never convert because intent filters are missing.',
          'EU privacy & targeting shifts make broad pixel-only campaigns burn cash fast.',
          'Without CAPI feedback, Meta keeps finding tire-kickers instead of real buyers.'
        ],
        costLines: [
          '€2,000–€3,500 wasted per €10k Meta ad spend',
          'No-show & junk lead rates climbing past 50%',
          'Creative fatigue spiking CPMs across local European markets',
          'Zero visibility on which ad actually drove booked revenue'
        ],
        steps: [
          '1️⃣ Local Radius & Offer Hook – filter out non-buyers directly in your ad copy & creative',
          '2️⃣ Lead Quality Gate – optimize Meta forms & WhatsApp funnels for high-intent local buyers',
          '3️⃣ CRM + CAPI Feedback – send real booked customers back to Meta so the algorithm learns fast'
        ],
        hashtags: '#FacebookAds #MetaAds #EuropeLocalBusiness #LocalLeadGen #PaidSocial #TauhidAdsLab #DigitalMarketing'
      })
    };
  }

  return {
    source_reddit_title: top.title,
    source_subreddit: `r/${top.subreddit}`,
    headline: 'BROKEN SERVER-SIDE TRACKING IS DRAINING YOUR ROAS',
    concept: '25-35% of real conversion signals vanish without clean Meta CAPI & GTM server-side deduplication.',
    caption: buildFormattedCaption({
      hook: '🚨 Your ad dashboard is lying to you.',
      problemIntro: 'If your platform reporting doesn’t match your real bank deposits — your server-side tracking is broken, and your ad algorithm is optimizing on pure fiction.',
      bullets: [
        '25-35% of your real conversion data is vanishing under iOS & ad blockers.',
        'Meta Advantage+ & Google Smart Bidding are chasing cheap clicks — not high-LTV buyers.',
        'Your ROAS number? Inflated or blind. Your CPA? Higher than it should be.'
      ],
      costLines: [
        '$3,000–$4,000 lost per $10k ad spend',
        'CPA jumps 20-30% higher than it should be',
        'ROAS drops 15-25% below true performance',
        'GDPR compliance risk from unhashed or misconfigured events'
      ],
      steps: [
        '1️⃣ Server-Side Pulse – verify CNAME, SSL & CAPI endpoint → 100% conversion capture',
        '2️⃣ Attribution Integrity – audit event_id deduplication & EMQ scores → no more fake ROAS',
        '3️⃣ Cross-Platform Sync – compare backend revenue, Ads Manager & bank deposits → find the exact leak'
      ],
      hashtags: '#ServerSideTracking #MetaCAPI #GoogleTagManager #GA4 #AdSpendLeak #TauhidAdsLab #DigitalMarketing'
    })
  };
}

function buildFormattedCaption({ hook, problemIntro, bullets, costLines, steps, hashtags }) {
  return `${hook}

${problemIntro}

${bullets.map(b => `→ ${b}`).join('\n')}

Here's what this setup actually costs you:
${costLines.map(c => `✘ ${c}`).join('\n')}

I'll find your exact leak in 5 minutes. No sales pitch. No slides.

I'll check 3 things:
${steps.join('\n')}

Stop the bleed. Lower your CPA. Restore the margins you've been missing.

🌐 Visit : http://tauhidadslab.com/
📲 Call / WhatsApp : +8801624608468
📅 Book a Free 30-Min Strategy Call: https://calendly.com/tauhidadslab/30min

${hashtags}`;
}

async function generateWithGemini(slotKey, posts) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');

  const cfg = SLOT_CONFIG[slotKey];
  const redditContext = posts
    .map((p, i) => `${i + 1}. [r/${p.subreddit}] "${p.title}"${p.selftext ? ` — ${p.selftext}` : ''}`)
    .join('\n');

  const prompt = `You are Tauhidul Islam (Tauhid Ads Lab), a performance marketing & server-side tracking specialist helping businesses fix wasted ad spend and broken tracking.

Analyze these REAL Reddit discussions from the last 24 hours:
${redditContext}

TASK FOR SLOT: ${cfg.label}
AUDIENCE RULE: ${cfg.focusPrompt}

Pick the SINGLE most relevant pain point from the Reddit threads above (adapting it cleanly to the audience rule) and generate a JSON object with:
1. "source_reddit_title": exact title of the Reddit thread you selected
2. "source_subreddit": e.g. "r/PPC"
3. "headline": punchy uppercase-ready poster headline (max 9 words, ideally with a colon ":" separating part 1 and part 2, e.g. "EUROPEAN LOCAL ADS: STOP WASTING SEARCH BUDGET")
4. "concept": concise 1-sentence poster subheadline (max 22 words) explaining the pain/solution clearly
5. "hook": 1-line scroll-stopping opening starting with "🚨 "
6. "problemIntro": 2 short sentences explaining why their dashboard/ads are lying or bleeding money (specific to the Reddit topic)
7. "bullets": array of 3 punchy bullet strings (without leading arrow) showing what is happening behind the scenes (use realistic numbers like 25-35%)
8. "costLines": array of 4 short impact lines (without leading ✘) showing the exact cost (wasted budget, higher CPA, lost leads/ROAS, compliance/tracking gap)
9. "steps": array of 3 audit steps starting with "1️⃣ ", "2️⃣ ", "3️⃣ " showing how your 5-minute free audit fixes it
10. "hashtags": string of 6-8 relevant hashtags including #TauhidAdsLab #DigitalMarketing

Return ONLY valid JSON. No markdown fences.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.65, responseMimeType: 'application/json' }
      })
    }
  );

  const data = await res.json();
  if (!res.ok || !data.candidates?.[0]?.content?.parts?.[0]?.text) {
    throw new Error(`Gemini error: ${JSON.stringify(data).slice(0, 200)}`);
  }

  const rawText = data.candidates[0].content.parts[0].text.trim();
  const parsed = JSON.parse(rawText.replace(/^```json\s*|\s*```$/g, ''));

  return {
    source_reddit_title: parsed.source_reddit_title || posts[0]?.title || cfg.label,
    source_subreddit: parsed.source_subreddit || (posts[0] ? `r/${posts[0].subreddit}` : 'r/PPC'),
    headline: parsed.headline,
    concept: parsed.concept,
    caption: buildFormattedCaption({
      hook: parsed.hook,
      problemIntro: parsed.problemIntro,
      bullets: parsed.bullets || [],
      costLines: parsed.costLines || [],
      steps: parsed.steps || [],
      hashtags: parsed.hashtags || '#TauhidAdsLab #DigitalMarketing'
    })
  };
}

async function analyzeAndGenerateSlot(slotKey) {
  const cfg = SLOT_CONFIG[slotKey];
  if (!cfg) throw new Error(`Unknown slot: ${slotKey}`);

  console.log(`[Analyzer] Fetching last 24h Reddit discussions for ${cfg.label}...`);
  const posts = await gatherRedditDiscussions(slotKey);
  console.log(`[Analyzer] Found ${posts.length} relevant Reddit discussions.`);

  let generated;
  try {
    generated = await generateWithGemini(slotKey, posts);
    console.log(`[Analyzer] Synthesized topic via Gemini from ${generated.source_subreddit}: "${generated.source_reddit_title}"`);
  } catch (err) {
    console.warn(`[Analyzer] Gemini fallback triggered (${err.message})`);
    generated = buildFallbackContent(slotKey, posts);
  }

  return {
    slot: slotKey,
    label: cfg.label,
    tagPill: cfg.tagPill,
    statusBadge: cfg.statusBadge,
    publishTimeBst: cfg.publishTimeBst,
    prepCutoffBst: cfg.prepCutoffBst,
    ...generated
  };
}

module.exports = { SLOT_CONFIG, analyzeAndGenerateSlot };
