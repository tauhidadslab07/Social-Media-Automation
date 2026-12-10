const fs = require('fs');
const path = require('path');
const dns = require('dns');

if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const { postFacebook, postLinkedIn } = require('./auto_publisher');
const { sendTelegramMessage } = require('./notify_telegram');
const { analyzeAndGenerateSlot, SLOT_CONFIG } = require('./reddit_analyzer');
const { renderPoster } = require('./generate_poster');

const STATE_PATH = path.join(__dirname, 'published_state.json');
const QUEUE_PATH = path.join(__dirname, 'daily_queue.json');
const QUEUE_DIR = path.join(__dirname, 'queue');

function getBstDateStr(now = new Date()) {
  const bstMs = now.getTime() + 6 * 3600 * 1000;
  return new Date(bstMs).toISOString().split('T')[0];
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function isPaused() {
  const state = readJson(STATE_PATH, { paused: false, history: [] });
  return state.paused === true || process.env.AUTO_POST_DISABLED === 'true';
}

async function isPublishedOnRemote(slotKey, bstDate) {
  if (process.env.GITHUB_ACTIONS === 'true') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://api.github.com/repos/tauhidadslab07/Social-Media-Automation/contents/published_state.json?t=${Date.now()}`,
      {
        headers: {
          Accept: 'application/vnd.github.raw+json',
          'User-Agent': 'TauhidAdsLab-LocalBackup/1.0'
        },
        signal: controller.signal
      }
    );
    clearTimeout(timer);
    if (!res.ok) return false;
    const remoteState = await res.json();
    return (remoteState.history || []).some(
      h => h.slot === slotKey && h.date === bstDate && h.status === 'PUBLISHED'
    );
  } catch {
    return false;
  }
}

async function waitForInternet(maxRetries = 10, delayMs = 15000) {
  const dnsPromises = require('dns').promises;
  for (let i = 1; i <= maxRetries; i++) {
    try {
      await dnsPromises.lookup('graph.facebook.com');
      return true;
    } catch {
      console.log(`[Network] Waiting for internet (${i}/${maxRetries})...`);
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
  return false;
}

async function prepSlot(slotKey, { force = false, skipTelegram = false } = {}) {
  const cfg = SLOT_CONFIG[slotKey];
  if (!cfg) throw new Error(`Unknown slot: ${slotKey}`);

  if (isPaused()) {
    console.log('[AUTO-POST PAUSED] Prep skipped because automation is paused.');
    return null;
  }

  const bstDate = getBstDateStr();
  if (!force && (await isPublishedOnRemote(slotKey, bstDate))) {
    console.log(`[Sync] Cloud already published ${cfg.label} for ${bstDate}. Skipping local prep.`);
    return null;
  }

  const queue = readJson(QUEUE_PATH, { slots: {} });
  const existing = queue.slots?.[slotKey];

  if (!force && existing && existing.date === bstDate && existing.posterPath && fs.existsSync(existing.posterPath)) {
    console.log(`[Prep] ${cfg.label} already prepared for ${bstDate}.`);
    return existing;
  }

  const online = await waitForInternet();
  if (!online) throw new Error('No internet connection available for Reddit analysis.');

  const content = await analyzeAndGenerateSlot(slotKey);
  fs.mkdirSync(QUEUE_DIR, { recursive: true });
  const posterPath = path.join(QUEUE_DIR, `poster_${slotKey}.jpg`);

  await renderPoster({
    headline: content.headline,
    concept: content.concept,
    tagPill: content.tagPill,
    statusBadge: content.statusBadge,
    outputPath: posterPath
  });

  const entry = {
    slot: slotKey,
    label: cfg.label,
    date: bstDate,
    preparedAt: new Date().toISOString(),
    source_subreddit: content.source_subreddit,
    source_reddit_title: content.source_reddit_title,
    headline: content.headline,
    concept: content.concept,
    caption: content.caption,
    posterPath
  };

  queue.slots = queue.slots || {};
  queue.slots[slotKey] = entry;
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2));
  console.log(`[Prep] Saved queued post and poster for ${cfg.label} (${bstDate}).`);

  if (!skipTelegram) {
    const msg =
      `📝 <b>Post Ready &amp; Queued!</b>\n\n` +
      `🎯 <b>Slot:</b> ${escapeHtml(cfg.label)}\n` +
      `⏰ <b>Scheduled Publish:</b> ${escapeHtml(cfg.publishTimeBst)}\n` +
      `🔎 <b>Reddit 24h Signal:</b> ${escapeHtml(content.source_subreddit)} — "${escapeHtml(content.source_reddit_title)}"\n\n` +
      `📌 <b>Headline:</b> ${escapeHtml(content.headline)}\n` +
      `🖼️ <b>Poster:</b> Branded with your profile photo (🟢 Ready)\n\n` +
      `<i>Auto-publish will run at ${escapeHtml(cfg.publishTimeBst)}.</i>`;
    await sendTelegramMessage(msg);
  }

  return entry;
}

async function publishSlot(slotKey, { force = false } = {}) {
  const cfg = SLOT_CONFIG[slotKey];
  if (!cfg) throw new Error(`Unknown slot: ${slotKey}`);

  if (isPaused()) {
    console.log('[AUTO-POST PAUSED] Publish skipped because automation is paused.');
    return;
  }

  const online = await waitForInternet();
  if (!online) throw new Error('No internet connection available for publishing.');

  const bstDate = getBstDateStr();
  const state = readJson(STATE_PATH, { paused: false, current_day: 0, history: [] });
  state.history = state.history || [];

  const alreadyPublished = state.history.find(
    h => h.slot === slotKey && h.date === bstDate && h.status === 'PUBLISHED'
  );
  if (!force && alreadyPublished) {
    console.log(`[Publish] ${cfg.label} already published today (${bstDate}). Skipping.`);
    return;
  }

  if (!force && (await isPublishedOnRemote(slotKey, bstDate))) {
    console.log(`[Sync] Cloud already published ${cfg.label} for ${bstDate}. Skipping duplicate local publish.`);
    return;
  }

  const queue = readJson(QUEUE_PATH, { slots: {} });
  let queued = queue.slots?.[slotKey];

  if (!queued || queued.date !== bstDate || !queued.posterPath || !fs.existsSync(queued.posterPath)) {
    console.log(`[Publish] No prepared post found for ${cfg.label} on ${bstDate}. Running prep now...`);
    queued = await prepSlot(slotKey, { force: true, skipTelegram: true });
  }

  let fbPostId = null;
  let liPostId = null;

  try {
    console.log(`[Publish] Publishing ${cfg.label} to Facebook...`);
    fbPostId = await postFacebook(queued.posterPath, queued.caption);
    console.log(`[Publish] Facebook Success! Post ID: ${fbPostId}`);

    console.log(`[Publish] Publishing ${cfg.label} to LinkedIn...`);
    liPostId = await postLinkedIn(queued.posterPath, queued.caption, queued.headline);
    console.log(`[Publish] LinkedIn Success! Post ID: ${liPostId}`);

    const nextDay = (state.current_day || 0) + 1;
    state.current_day = nextDay;
    state.history.push({
      day: nextDay,
      slot: slotKey,
      date: bstDate,
      item: `${cfg.label}: ${queued.headline}`,
      reddit_source: `${queued.source_subreddit}: ${queued.source_reddit_title}`,
      facebook_post_id: fbPostId,
      linkedin_post_id: liPostId,
      status: 'PUBLISHED'
    });
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));

    const fbUrl = fbPostId
      ? `https://www.facebook.com/1325501797313655/posts/${fbPostId.replace('1325501797313655_', '')}`
      : 'N/A';
    const liUrl = liPostId
      ? `https://www.linkedin.com/feed/update/${liPostId}`
      : 'N/A';

    const msg =
      `🔔 <b>${escapeHtml(cfg.label)} Post Live!</b>\n\n` +
      `📅 <b>Date:</b> ${bstDate} (${escapeHtml(cfg.publishTimeBst)})\n` +
      `📌 <b>Headline:</b> ${escapeHtml(queued.headline)}\n` +
      `⚡ <b>Status:</b> 🟢 <b>PUBLISHED</b>\n\n` +
      `🔗 <b>Live Post Links:</b>\n` +
      `📘 <a href="${fbUrl}">Facebook Post</a>\n` +
      `💼 <a href="${liUrl}">LinkedIn Post</a>`;
    await sendTelegramMessage(msg);
  } catch (err) {
    console.error(`[Publish] Error publishing ${cfg.label}:`, err.message);
    state.history.push({
      day: (state.current_day || 0) + 1,
      slot: slotKey,
      date: bstDate,
      item: `${cfg.label}: ${queued?.headline || 'Unknown'}`,
      facebook_post_id: fbPostId,
      linkedin_post_id: liPostId,
      status: 'FAILED',
      error: err.message
    });
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));

    const errMsg =
      `⚠️ <b>ALERT: ${escapeHtml(cfg.label)} Post Failed!</b>\n\n` +
      `📅 <b>Date:</b> ${bstDate}\n` +
      `⚡ <b>Status:</b> 🔴 <b>FAILED</b>\n` +
      `❌ <b>Error:</b> <code>${escapeHtml(err.message)}</code>`;
    await sendTelegramMessage(errMsg);
    throw err;
  }
}

async function main() {
  const [action, slotKey, ...rest] = process.argv.slice(2);
  const force = rest.includes('--force');

  if (!['prep', 'publish'].includes(action) || !SLOT_CONFIG[slotKey]) {
    console.error('Usage: node slot_automation.js <prep|publish> <google_ads|facebook_ads|server_side> [--force]');
    process.exit(1);
  }

  if (action === 'prep') {
    await prepSlot(slotKey, { force });
  } else {
    await publishSlot(slotKey, { force });
  }
}

module.exports = { prepSlot, publishSlot };

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
