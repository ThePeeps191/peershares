/* ---------- start ---------- */
let bootedFor; // the account the app last booted for (null: signed out)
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
