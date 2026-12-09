/* ---------- start ---------- */
if (sb) {
  if (isHostRoute()) hostStart();
  else
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'INITIAL_SESSION' || ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') {
        if (ev === 'SIGNED_IN' && S.session && session && S.session.user.id === session.user.id) return;
        setTimeout(() => boot(session), 0);
      } else if (session) S.session = session;
    });
}
