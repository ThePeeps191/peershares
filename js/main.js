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
