const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const FFMPEG = 'C:\\Users\\HP\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.1-essentials_build\\bin\\ffmpeg.exe';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const WORK_DIR = path.join(__dirname, 'reels_assets', 'lsa_reel');
const OUT_DIR = path.join(__dirname, 'reels_output');
const FINAL_MP4 = path.join(OUT_DIR, 'lsa_pmax_migration_reel.mp4');

function getWavDurationSec(wavPath) {
  const buf = fs.readFileSync(wavPath);
  const byteRate = buf.readUInt32LE(28);
  let offset = 12;
  while (offset < buf.length - 8) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      return chunkSize / byteRate;
    }
    offset += 8 + chunkSize;
  }
  return 5.0;
}

const SCENES = [
  {
    id: 's1',
    badge: '🚨 MAJOR GOOGLE LSA SHIFT',
    badgeColor: '#ef4444',
    titleWhite: 'HVAC • PLUMBING • CONTRACTORS',
    titleAccent: 'STOP SCROLLING RIGHT NOW',
    accentColor: '#38bdf8',
    cardHtml: `
      <div class="card alert-card">
        <div class="card-tag" style="color:#f87171;">LIVE PLATFORM UPDATE</div>
        <div class="card-big">Standalone LSA is changing</div>
        <div class="card-sub">If you run Google Local Services Ads, this directly impacts your leads &amp; budget.</div>
      </div>`,
    caption: 'If you run Google Local Services Ads for your HVAC, plumbing, or contracting business—stop scrolling, because a major shift is happening right now.'
  },
  {
    id: 's2',
    badge: '🔄 PLATFORM MERGER',
    badgeColor: '#38bdf8',
    titleWhite: 'LSA FOLDING INTO',
    titleAccent: 'GOOGLE ADS PMAX',
    accentColor: '#38bdf8',
    cardHtml: `
      <div class="flow-box">
        <div class="flow-node">Standalone LSA Platform</div>
        <div class="flow-arrow">⬇ FOLDING INTO</div>
        <div class="flow-node active">Main Google Ads Interface<br/><span>Specialized Performance Max (Pay-Per-Lead)</span></div>
      </div>`,
    caption: 'Google is folding the standalone Local Services Ads platform directly into the main Google Ads interface as a specialized Performance Max pay-per-lead campaign.'
  },
  {
    id: 's3',
    badge: '✅ THE GOOD NEWS',
    badgeColor: '#10b981',
    titleWhite: 'WHAT YOU KEEP',
    titleAccent: 'DURING THE SHIFT',
    accentColor: '#10b981',
    cardHtml: `
      <div class="stack-cards">
        <div class="mini-card green">
          <div class="icon">✓</div>
          <div>
            <div class="m-title">Pay-Per-Lead Billing</div>
            <div class="m-sub">You still only pay for actual leads—not empty clicks.</div>
          </div>
        </div>
        <div class="mini-card green">
          <div class="icon">✓</div>
          <div>
            <div class="m-title">Google Verified Badge</div>
            <div class="m-sub">Your trusted Google Verified badge stays intact.</div>
          </div>
        </div>
      </div>`,
    caption: 'The good news? You still keep your pay-per-lead billing—so you only pay for actual leads—and you keep your trusted Google Verified badge.'
  },
  {
    id: 's4',
    badge: '⚠️ CRITICAL CATCH #1',
    badgeColor: '#f59e0b',
    titleWhite: 'THE BUDGET CATCH',
    titleAccent: 'OWNERS ARE MISSING',
    accentColor: '#fbbf24',
    cardHtml: `
      <div class="card warn-card">
        <div class="card-tag" style="color:#fbbf24;">BUDGET RULE CHANGE</div>
        <div class="compare-row">
          <div class="c-box old"><span>OLD</span><br/>Weekly Caps</div>
          <div class="c-arrow">➔</div>
          <div class="c-box new"><span>NEW</span><br/>Daily Limits</div>
        </div>
        <div class="card-sub">Daily pacing works differently than weekly caps—watch your spend closely.</div>
      </div>`,
    caption: 'But here is the critical catch most business owners are missing: First, your budgets move to daily limits instead of weekly caps.'
  },
  {
    id: 's5',
    badge: '🚨 CRITICAL CATCH #2',
    badgeColor: '#ef4444',
    titleWhite: 'HISTORICAL REPORTS',
    titleAccent: 'DO NOT TRANSFER',
    accentColor: '#f87171',
    cardHtml: `
      <div class="card danger-card">
        <div class="card-tag" style="color:#f87171;">DATA LOSS WARNING</div>
        <div class="card-big">0% Auto-Transfer</div>
        <div class="card-sub">Your historical LSA lead &amp; spend reports will NOT migrate automatically.</div>
      </div>`,
    caption: 'Second, your historical LSA lead and spend reports do NOT transfer automatically during migration.'
  },
  {
    id: 's6',
    badge: '📩 MIGRATE SAFELY',
    badgeColor: '#10b981',
    titleWhite: 'BACK UP YOUR DATA',
    titleAccent: 'BEFORE YOU MIGRATE',
    accentColor: '#10b981',
    cardHtml: `
      <div class="card cta-card">
        <div class="step">1️⃣ Export &amp; back up historical LSA lead &amp; spend data today</div>
        <div class="step">2️⃣ Adjust pacing for daily Performance Max limits</div>
        <div class="cta-pill">Send Us a Message for Safe Migration →</div>
      </div>`,
    caption: 'So before you migrate, export and back up all your historical lead and spend data today. Want help migrating safely into Performance Max without losing performance? Send us a message!'
  }
];

function buildSceneHtml(scene, idx, total, profileBase64) {
  const progressPct = Math.round(((idx + 1) / total) * 100);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    background:
      radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.14) 0%, rgba(14, 165, 233, 0.08) 38%, transparent 70%),
      linear-gradient(165deg, #060b16 0%, #0b1526 55%, #050912 100%);
    color: #ffffff;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 90px 64px 110px 64px;
  }
  .top-progress {
    width: 100%;
    height: 8px;
    background: rgba(255,255,255,0.12);
    border-radius: 99px;
    overflow: hidden;
    margin-bottom: 28px;
  }
  .top-progress-fill {
    width: ${progressPct}%;
    height: 100%;
    background: linear-gradient(90deg, #10b981, #38bdf8);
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
  .avatar {
    width: 78px;
    height: 78px;
    border-radius: 20px;
    border: 2.5px solid #10b981;
    object-fit: cover;
    object-position: center top;
  }
  .brand-name { font-size: 28px; font-weight: 800; letter-spacing: 0.5px; }
  .brand-sub { font-size: 16px; color: #94a3b8; font-weight: 600; margin-top: 3px; }
  .step-num {
    padding: 10px 20px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.9);
    border: 1.5px solid rgba(56, 189, 248, 0.4);
    font-size: 20px;
    font-weight: 700;
    color: #38bdf8;
  }
  .center-block {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 34px;
  }
  .badge {
    align-self: flex-start;
    padding: 12px 26px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.9);
    border: 2px solid ${scene.badgeColor};
    color: ${scene.badgeColor};
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 1px;
  }
  .headline {
    font-size: 68px;
    font-weight: 900;
    line-height: 1.08;
    letter-spacing: -1px;
  }
  .headline .acc { color: ${scene.accentColor}; display: block; margin-top: 8px; }
  .card {
    background: rgba(15, 23, 42, 0.88);
    border: 2px solid rgba(56, 189, 248, 0.35);
    border-radius: 32px;
    padding: 42px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  .alert-card { border-color: rgba(239, 68, 68, 0.6); }
  .warn-card { border-color: rgba(245, 158, 11, 0.65); }
  .danger-card { border-color: rgba(239, 68, 68, 0.75); background: rgba(40, 12, 18, 0.85); }
  .cta-card { border-color: rgba(16, 185, 129, 0.7); display: flex; flex-direction: column; gap: 22px; }
  .card-tag { font-size: 20px; font-weight: 800; letter-spacing: 1.5px; margin-bottom: 14px; }
  .card-big { font-size: 48px; font-weight: 900; color: #ffffff; margin-bottom: 14px; }
  .card-sub { font-size: 28px; color: #cbd5e1; line-height: 1.4; }
  .flow-box { display: flex; flex-direction: column; gap: 18px; align-items: center; }
  .flow-node {
    width: 100%;
    padding: 34px;
    border-radius: 26px;
    background: rgba(15, 23, 42, 0.9);
    border: 2px solid rgba(148, 163, 184, 0.35);
    font-size: 34px;
    font-weight: 800;
    text-align: center;
  }
  .flow-node.active {
    border-color: #10b981;
    background: rgba(16, 185, 129, 0.14);
    box-shadow: 0 0 40px rgba(16, 185, 129, 0.2);
  }
  .flow-node span { display: block; font-size: 24px; color: #34d399; margin-top: 8px; font-weight: 700; }
  .flow-arrow { font-size: 26px; font-weight: 800; color: #38bdf8; letter-spacing: 1px; }
  .stack-cards { display: flex; flex-direction: column; gap: 24px; }
  .mini-card {
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 32px;
    border-radius: 28px;
    background: rgba(16, 185, 129, 0.12);
    border: 2px solid rgba(16, 185, 129, 0.55);
  }
  .mini-card .icon {
    width: 68px; height: 68px; border-radius: 50%;
    background: #10b981; color: #04130d;
    display: flex; align-items: center; justify-content: center;
    font-size: 36px; font-weight: 900; flex-shrink: 0;
  }
  .m-title { font-size: 34px; font-weight: 800; color: #ffffff; }
  .m-sub { font-size: 24px; color: #cbd5e1; margin-top: 6px; }
  .compare-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 18px 0 24px 0; }
  .c-box {
    flex: 1; padding: 26px; border-radius: 20px; text-align: center;
    font-size: 30px; font-weight: 800;
  }
  .c-box span { font-size: 18px; letter-spacing: 1px; opacity: 0.8; }
  .c-box.old { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; }
  .c-box.new { background: rgba(245, 158, 11, 0.22); border: 2px solid #fbbf24; color: #fef3c7; }
  .c-arrow { font-size: 38px; font-weight: 900; color: #fbbf24; }
  .step { font-size: 28px; font-weight: 700; color: #f1f5f9; line-height: 1.35; }
  .cta-pill {
    margin-top: 10px;
    padding: 24px 32px;
    border-radius: 999px;
    background: linear-gradient(135deg, #34d399, #10b981);
    color: #04130d;
    font-size: 28px;
    font-weight: 900;
    text-align: center;
  }
  .caption-box {
    background: rgba(2, 6, 23, 0.9);
    border: 1.5px solid rgba(148, 163, 184, 0.28);
    border-radius: 24px;
    padding: 26px 32px;
    font-size: 29px;
    font-weight: 700;
    line-height: 1.38;
    color: #f8fafc;
    text-align: center;
  }
</style>
</head>
<body>
  <div>
    <div class="top-progress"><div class="top-progress-fill"></div></div>
    <div class="header">
      <div class="brand">
        <img class="avatar" src="${profileBase64}" />
        <div>
          <div class="brand-name">TAUHID ADS LAB</div>
          <div class="brand-sub">GOOGLE ADS &amp; TRACKING</div>
        </div>
      </div>
      <div class="step-num">${idx + 1} / ${total}</div>
    </div>
  </div>

  <div class="center-block">
    <div class="badge">${scene.badge}</div>
    <div class="headline">
      ${scene.titleWhite}
      <span class="acc">${scene.titleAccent}</span>
    </div>
    ${scene.cardHtml}
  </div>

  <div class="caption-box">“${scene.caption}”</div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const profileBase64 = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'tauhid_profile.jpg')).toString('base64');

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const durations = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    for (let i = 0; i < SCENES.length; i++) {
      const sc = SCENES[i];
      const html = buildSceneHtml(sc, i, SCENES.length, profileBase64);
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      const pngPath = path.join(WORK_DIR, `${sc.id}.png`);
      await page.screenshot({ path: pngPath, type: 'png' });

      const wavPath = path.join(WORK_DIR, `${sc.id}.wav`);
      const wavDur = getWavDurationSec(wavPath);
      const padDur = Number((wavDur + 0.35).toFixed(2));
      durations.push({ id: sc.id, wavPath, pngPath, wavDur, padDur });
      console.log(`Rendered ${sc.id}.png (voice: ${wavDur.toFixed(2)}s, scene: ${padDur}s)`);
    }
  } finally {
    await browser.close();
  }

  // Render each scene MP4 with subtle zoom motion + padded voice audio
  const sceneMp4s = [];
  for (const d of durations) {
    const mp4Path = path.join(WORK_DIR, `${d.id}.mp4`);
    execFileSync(FFMPEG, [
      '-y',
      '-i', d.pngPath,
      '-i', d.wavPath,
      '-filter_complex',
      `[0:v]scale=1134:2016,zoompan=z='min(zoom+0.0008,1.05)':d=${Math.ceil(d.padDur * 30)}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,format=yuv420p[v];[1:a]apad=pad_dur=0.35,atrim=0:${d.padDur},equalizer=f=120:t=q:w=1:g=3,acompressor=threshold=-16dB:ratio=3:attack=5:release=60[a]`,
      '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
      mp4Path
    ], { stdio: 'inherit' });
    sceneMp4s.push(mp4Path);
  }

  // Concat scenes
  const concatTxt = path.join(WORK_DIR, 'concat.txt');
  fs.writeFileSync(concatTxt, sceneMp4s.map(p => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
  const rawConcat = path.join(WORK_DIR, 'raw_concat.mp4');
  execFileSync(FFMPEG, [
    '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-c', 'copy', rawConcat
  ], { stdio: 'inherit' });

  // Mix subtle background music
  const bgm = path.join(__dirname, 'reels_assets', 'audio', 'lofi_chill_1.mp3');
  if (fs.existsSync(bgm)) {
    const totalDur = durations.reduce((acc, d) => acc + d.padDur, 0).toFixed(2);
    execFileSync(FFMPEG, [
      '-y',
      '-i', rawConcat,
      '-stream_loop', '-1', '-t', String(totalDur), '-i', bgm,
      '-filter_complex', `[1:a]volume=0.10[bgm];[0:a][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
      '-map', '0:v', '-map', '[aout]',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
      FINAL_MP4
    ], { stdio: 'inherit' });
  } else {
    fs.copyFileSync(rawConcat, FINAL_MP4);
  }

  console.log('FINAL REEL READY:', FINAL_MP4);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
