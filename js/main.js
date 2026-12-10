/* ---------- start ---------- */
let bootedFor; // the account the app last booted for (null: signed out)
// Instant start without waiting for sign-in: supabase-js keeps the session in localStorage, but before it reports it
// may first refresh it (a network round trip, about once an hour). So the saved copy for the account stored there
// is drawn at once. If that sign-in turns out to be gone, boot(null) shows the login page and deletes the copy.
if (sb && !isHostRoute()) {
  let uid = null;
  try {
    uid = JSON.parse(localStorage.getItem(`sb-${new URL(SB_URL).hostname.split('.')[0]}-auth-token`))?.user?.id;
  } catch {}
  if (uid)
    snapRead(uid).then((snap) => {
      if (snap && !bootStarted) drawSaved(snap);
    });
}
if (sb) {
  if (isHostRoute()) hostStart();
  else
    // supabase-js reports a returning player twice (SIGNED_IN while restoring the session, then INITIAL_SESSION),
    // and may repeat SIGNED_IN later; booting for each loaded everything twice. Boot once per signed-in account.
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'INITIAL_SESSION' || ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') {
        const uid = session?.user.id ?? null;
        if (ev !== 'SIGNED_OUT' && uid && uid === bootedFor) {
          S.session = session;
          return;
        }
        bootedFor = uid;
        setTimeout(() => boot(session), 0);
      } else if (session) S.session = session;
    });
}
// sw.js opens the site from a saved, complete set of its own files (see the comment there). Not on a local dev server,
// so edits show on reload; set localStorage 'ps-sw' to '1' to try it there.
if ('serviceWorker' in navigator) {
  let local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  try {
    if (localStorage.getItem('ps-sw') === '1') local = false;
  } catch {}
  if (!local) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // A deploy came out while this page was opening from the old saved files: if the player hasn't done anything yet
  // (first seconds), quietly reload into the new version (at most once a minute); otherwise say so.
  let touched = false;
  for (const ev of ['pointerdown', 'keydown'])
    addEventListener(ev, () => (touched = true), { capture: true, once: true });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data !== 'ps-new-version') return;
    let last = 0;
    try {
      last = Number(sessionStorage.getItem('ps-sw-reload')) || 0;
    } catch {}
    if (!touched && performance.now() < 8000 && Date.now() - last > 60000) {
      try {
        sessionStorage.setItem('ps-sw-reload', String(Date.now()));
      } catch {}
      location.reload();
    } else
      toast('A new version of PeerShares is ready. Reload the page to get it.', false, {
        title: 'Update',
        scrawl: 'fresh!',
      });
  });
}
