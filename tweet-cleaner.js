// X (Twitter) Tweet Cleaner
// Deletes your own non-pinned posts that have fewer than LIKE_THRESHOLD likes.
// Patient by design: waits out slow loading and rate limits, clicks X's "Retry"
// button when the timeline errors, and retries posts that failed.
//
// Usage: open your profile, Replies tab, or a search like
//   from:YOUR_HANDLE since:2016-01-01 until:2017-01-01   (Latest tab)
// then paste this into the DevTools console and press Enter.
// Stop it any time with:  stopDeleter = true
//
// Deletions are permanent. Set DRY_RUN = true first to preview.

(async () => {
  // Leave blank to auto-detect the signed-in account.
  let HANDLE = '';
  if (!HANDLE) {
    const href = document.querySelector('[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href');
    HANDLE = href ? href.replace('/', '') : '';
  }
  if (!HANDLE) { console.error('Could not detect your handle. Set HANDLE manually.'); return; }
  const LIKE_THRESHOLD = 100;
  const DRY_RUN = false;            // true = only log what would be deleted

  const DELAY_MS = 5000;             // pause between deletions
  const MENU_TIMEOUT_MS = 10000;     // how long to wait for menu / confirm
  const FAILS_BEFORE_COOLDOWN = 3;   // consecutive failed deletes = probably rate limited
  const COOLDOWN_MS = 10 * 60000;    // 10 min rest when rate limited
  const MAX_STALL_MINUTES = 20;      // give up only after this long with nothing new loading
  const MAX_RETRIES_PER_TWEET = 3;

  window.stopDeleter = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

  const done = new Set();            // deleted, kept, pinned, reposts
  const attempts = new Map();        // link -> failed attempts
  let deleted = 0, kept = 0, failStreak = 0;
  let stallStart = null, stallWait = 3000;

  const waitFor = async (fn, timeout = MENU_TIMEOUT_MS) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el = fn();
      if (el) return el;
      await sleep(200);
    }
    return null;
  };

  const closeMenus = async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    (document.activeElement || document.body)
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(500);
  };

  const parseLikes = (article) => {
    const btn = article.querySelector('[data-testid="like"], [data-testid="unlike"]');
    if (!btn) return null;
    const m = (btn.getAttribute('aria-label') || '').replace(/,/g, '').match(/(\d+)/);
    if (m) return parseInt(m[1], 10);
    const txt = (btn.innerText || '').trim().toUpperCase();
    if (!txt) return 0;
    const n = parseFloat(txt);
    if (txt.endsWith('K')) return Math.round(n * 1000);
    if (txt.endsWith('M')) return Math.round(n * 1000000);
    return isNaN(n) ? 0 : n;
  };

  const getStatusLink = (article) => {
    const a = [...article.querySelectorAll('a[href*="/status/"]')].find((x) =>
      x.getAttribute('href').toLowerCase().startsWith(`/${HANDLE.toLowerCase()}/status/`));
    return a ? a.getAttribute('href').split('/').slice(0, 4).join('/') : null;
  };

  const contextText = (article) =>
    article.querySelector('[data-testid="socialContext"]')?.innerText || '';

  const clickRetryIfShown = () => {
    const btn = [...document.querySelectorAll('[role="button"], button')]
      .find((b) => /^retry$/i.test((b.innerText || '').trim()));
    if (btn) { btn.click(); log('Timeline error — clicked Retry'); return true; }
    return false;
  };

  const tryDelete = async (article, link, likes) => {
    article.scrollIntoView({ block: 'center' });
    await sleep(500);
    const caret = article.querySelector('[data-testid="caret"]');
    if (!caret) return false;
    caret.click();

    const del = await waitFor(() =>
      [...document.querySelectorAll('[role="menuitem"]')]
        .find((el) => /^delete$/i.test(el.innerText.trim())));
    if (!del) { await closeMenus(); return false; }
    del.click();

    const confirm = await waitFor(() =>
      document.querySelector('[data-testid="confirmationSheetConfirm"]'));
    if (!confirm) { await closeMenus(); return false; }
    confirm.click();
    await sleep(800);
    return true;
  };

  log(`Starting for @${HANDLE}. Type  stopDeleter = true  to stop.`);

  while (!window.stopDeleter) {
    clickRetryIfShown();
    const articles = [...document.querySelectorAll('article[data-testid="tweet"]')];
    let progress = false;

    for (const article of articles) {
      if (window.stopDeleter) break;
      if (!article.isConnected) continue;
      const link = getStatusLink(article);
      if (!link || done.has(link)) continue;

      const ctx = contextText(article);
      if (/pinned|repost/i.test(ctx)) { done.add(link); continue; }

      const likes = parseLikes(article);
      if (likes === null) continue;               // not fully rendered yet, check again later
      if (likes >= LIKE_THRESHOLD) { done.add(link); kept++; progress = true; continue; }

      if (DRY_RUN) {
        log(`[dry run] would delete (${likes} likes): https://x.com${link}`);
        done.add(link); progress = true; continue;
      }

      const ok = await tryDelete(article, link, likes);
      if (ok) {
        done.add(link); deleted++; failStreak = 0; progress = true;
        log(`Deleted (${likes} likes): https://x.com${link} — total ${deleted}`);
        await sleep(DELAY_MS);
      } else {
        const n = (attempts.get(link) || 0) + 1;
        attempts.set(link, n);
        failStreak++;
        console.warn(`Couldn't delete (attempt ${n}): ${link}`);
        if (n >= MAX_RETRIES_PER_TWEET) done.add(link);
        if (failStreak >= FAILS_BEFORE_COOLDOWN) {
          log(`Looks rate limited. Resting ${COOLDOWN_MS / 60000} min...`);
          await sleep(COOLDOWN_MS);
          failStreak = 0;
        }
      }
    }

    if (progress) {
      stallStart = null; stallWait = 3000;
      window.scrollBy(0, window.innerHeight * 0.9);
      await sleep(2000);
      continue;
    }

    // Nothing new: X is slow, erroring, or we're at the end. Be patient.
    if (!stallStart) stallStart = Date.now();
    const stalledMin = (Date.now() - stallStart) / 60000;
    if (stalledMin >= MAX_STALL_MINUTES) break;

    clickRetryIfShown();
    window.scrollBy(0, -1500);                    // jiggle to re-trigger loading
    await sleep(1000);
    window.scrollTo(0, document.body.scrollHeight);
    log(`Waiting for more tweets to load (${stalledMin.toFixed(1)} min stalled, next check in ${stallWait / 1000}s)`);
    await sleep(stallWait);
    stallWait = Math.min(stallWait * 2, 120000);
  }

  log(`Finished. Deleted ${deleted}, kept ${kept} (${LIKE_THRESHOLD}+ likes). ` +
      `${window.stopDeleter ? 'Stopped by you.' : 'Nothing new loaded for ' + MAX_STALL_MINUTES + ' min.'}`);
})();
