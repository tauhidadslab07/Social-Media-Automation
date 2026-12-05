const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

function getExecutablePath() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : [
        '/usr/bin/google-chrome',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium'
      ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No Chrome/Chromium executable found for platform ${process.platform}`);
}

function splitHeadline(headline) {
  const upper = headline.toUpperCase();
  if (upper.includes(':')) {
    const idx = upper.indexOf(':');
    return {
      line1: upper.slice(0, idx + 1).trim(),
      line2: upper.slice(idx + 1).trim()
    };
  }
  if (upper.includes('–') || upper.includes('—')) {
    const sep = upper.includes('–') ? '–' : '—';
    const idx = upper.indexOf(sep);
    return {
      line1: upper.slice(0, idx).trim(),
      line2: upper.slice(idx + 1).trim()
    };
  }
  const words = upper.split(' ');
  const mid = Math.ceil(words.length / 2);
  return {
    line1: words.slice(0, mid).join(' '),
    line2: words.slice(mid).join(' ')
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPosterHTML({ headline, concept, tagPill, statusBadge }, profileBase64) {
  const { line1, line2 } = splitHeadline(headline);
  const pillParts = (tagPill || 'EUROPE LOCAL • HIGHER ROAS')
    .split('•')
    .map(s => s.trim())
    .filter(Boolean);
  const pillHtml = pillParts.map(p => `<span>•</span> ${escapeHtml(p)}`).join(' ');
  const badgeText = escapeHtml(statusBadge || '1:1 DATA RECONCILED');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px;
    height: 1080px;
    overflow: hidden;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    background:
      radial-gradient(circle at 50% 62%, rgba(16, 185, 129, 0.16) 0%, rgba(14, 165, 233, 0.08) 32%, transparent 62%),
      radial-gradient(circle at 80% 15%, rgba(16, 185, 129, 0.10) 0%, transparent 45%),
      linear-gradient(160deg, #070d19 0%, #091221 55%, #060b16 100%);
    color: #ffffff;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 46px 54px 44px 54px;
    position: relative;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .logo-box {
    width: 66px;
    height: 66px;
    border-radius: 16px;
    background: linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(56, 189, 248, 0.2));
    border: 1.5px solid rgba(56, 189, 248, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 24px rgba(16, 185, 129, 0.22);
  }
  .logo-t {
    font-size: 38px;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: -1px;
    line-height: 1;
  }
  .brand-text h1 {
    font-size: 30px;
    font-weight: 800;
    letter-spacing: 0.6px;
    color: #f8fafc;
    line-height: 1.1;
  }
  .brand-text p {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 1.6px;
    color: #94a3b8;
    margin-top: 5px;
  }
  .status-pill {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 12px 22px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.85);
    border: 1.5px solid rgba(16, 185, 129, 0.55);
    box-shadow: 0 0 22px rgba(16, 185, 129, 0.22);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.6px;
    color: #f1f5f9;
  }
  .status-dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 12px #10b981;
  }

  .copy-section {
    margin-top: 10px;
  }
  .tag-pill {
    display: inline-flex;
    align-items: center;
    padding: 8px 18px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.72);
    border: 1px solid rgba(56, 189, 248, 0.3);
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 1px;
    color: #e2e8f0;
    margin-bottom: 18px;
  }
  .tag-pill span {
    color: #38bdf8;
    margin: 0 6px;
  }
  .tag-pill span:first-child {
    margin-left: 0;
  }
  .headline {
    font-size: 46px;
    font-weight: 800;
    line-height: 1.12;
    letter-spacing: -0.5px;
    margin-bottom: 16px;
  }
  .headline .line1 {
    display: block;
    color: #ffffff;
  }
  .headline .line2 {
    display: block;
    color: #38bdf8;
  }
  .subheadline {
    font-size: 22px;
    font-weight: 500;
    line-height: 1.4;
    color: #cbd5e1;
    max-width: 960px;
  }

  .portrait-wrapper {
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 10px 0;
  }
  .portrait-frame {
    width: 400px;
    height: 400px;
    border-radius: 36px;
    padding: 4px;
    background: linear-gradient(135deg, #10b981 0%, #38bdf8 100%);
    box-shadow:
      0 0 45px rgba(16, 185, 129, 0.25),
      0 0 80px rgba(56, 189, 248, 0.18),
      0 20px 50px rgba(0, 0, 0, 0.6);
  }
  .portrait-inner {
    width: 100%;
    height: 100%;
    border-radius: 32px;
    overflow: hidden;
    background: #0f172a;
  }
  .portrait-inner img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center top;
    display: block;
  }

  .footer-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px 12px 26px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.85);
    border: 1.5px solid rgba(51, 65, 85, 0.85);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  }
  .footer-info {
    display: flex;
    align-items: center;
    gap: 24px;
    font-size: 20px;
    font-weight: 500;
    color: #e2e8f0;
  }
  .footer-item {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .footer-divider {
    width: 1px;
    height: 24px;
    background: rgba(148, 163, 184, 0.35);
  }
  .cta-btn {
    padding: 14px 28px;
    border-radius: 999px;
    background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
    color: #04130d;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: 0.2px;
    display: flex;
    align-items: center;
    gap: 8px;
    box-shadow: 0 0 24px rgba(16, 185, 129, 0.35);
  }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <div class="logo-box">
        <span class="logo-t">T</span>
      </div>
      <div class="brand-text">
        <h1>TAUHID ADS LAB</h1>
        <p>GOOGLE &amp; META ADS + TRACKING</p>
      </div>
    </div>
    <div class="status-pill">
      <span class="status-dot"></span>
      <span>${badgeText}</span>
    </div>
  </div>

  <div class="copy-section">
    <div class="tag-pill">${pillHtml}</div>
    <h2 class="headline">
      <span class="line1">${escapeHtml(line1)}</span>
      <span class="line2">${escapeHtml(line2)}</span>
    </h2>
    <p class="subheadline">${escapeHtml(concept)}</p>
  </div>

  <div class="portrait-wrapper">
    <div class="portrait-frame">
      <div class="portrait-inner">
        <img src="${profileBase64}" alt="Tauhidul Islam" />
      </div>
    </div>
  </div>

  <div class="footer-bar">
    <div class="footer-info">
      <div class="footer-item">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        <span>tauhidadslab.com</span>
      </div>
      <div class="footer-divider"></div>
      <div class="footer-item">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <span>WhatsApp: +8801624608468</span>
      </div>
    </div>
    <div class="cta-btn">Book Audit →</div>
  </div>
</body>
</html>`;
}

async function renderPoster({ headline, concept, tagPill, statusBadge, outputPath }) {
  const profilePath = path.join(__dirname, 'tauhid_profile.jpg');
  if (!fs.existsSync(profilePath)) {
    throw new Error('tauhid_profile.jpg not found in workspace.');
  }
  const profileBase64 = 'data:image/jpeg;base64,' + fs.readFileSync(profilePath).toString('base64');

  const browser = await puppeteer.launch({
    executablePath: getExecutablePath(),
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 1 });
    const html = buildPosterHTML({ headline, concept, tagPill, statusBadge }, profileBase64);
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await Promise.race([
      page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())),
      new Promise(r => setTimeout(r, 4000))
    ]);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    await page.screenshot({ path: outputPath, type: 'jpeg', quality: 94 });
    return outputPath;
  } finally {
    await browser.close();
  }
}

module.exports = { renderPoster };

if (require.main === module) {
  const args = process.argv.slice(2);
  const dayArg = args.find(a => a.startsWith('--day='));
  const targetDay = dayArg ? parseInt(dayArg.split('=')[1], 10) : 6;
  const outArg = args.find(a => a.startsWith('--out='));
  const outputPath = outArg
    ? outArg.split('=')[1]
    : path.join(__dirname, `day_${targetDay}_poster.jpg`);

  const topics = JSON.parse(fs.readFileSync(path.join(__dirname, 'topics_timeless_60days.json'), 'utf8'));
  const topic = topics.find(t => t.day === targetDay);
  if (!topic) {
    console.error(`Topic for day ${targetDay} not found.`);
    process.exit(1);
  }

  renderPoster({
    headline: topic.headline,
    concept: topic.concept,
    tagPill: 'STORE SPEED • HIGHER ROAS',
    statusBadge: '1:1 DATA RECONCILED',
    outputPath
  })
    .then(p => console.log(`Generated Day ${targetDay}: ${p}`))
    .catch(err => {
      console.error(err);
      process.exit(1);
    });
}
