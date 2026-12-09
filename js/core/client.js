let sb = null;
try {
  sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { flowType: 'pkce' } });
} catch (e) {
  $('#boot').textContent = 'Could not load PeerShares. Check your internet connection and refresh.';
}

/* Admin view sandbox: reads are live, writes never leave the page */
const ADMIN_READS = new Set([
  'host_snapshot',
  'am_i_admin',
  'my_account',
  'league_flags',
  'league_staff_list',
  'my_flags',
]);
const ADMIN_BLOCK = {
  data: null,
  error: { message: 'Admin view: nothing was posted. This sandbox is read-only, so the game is unchanged.' },
};
if (sb) {
  const _rpc = sb.rpc.bind(sb),
    _from = sb.from.bind(sb);
  sb.rpc = (fn, args, opts) =>
    typeof H !== 'undefined' && H.on && !ADMIN_READS.has(fn) ? Promise.resolve(ADMIN_BLOCK) : _rpc(fn, args, opts);
  sb.from = (t) => {
    const q = _from(t);
    if (typeof H !== 'undefined' && H.on)
      for (const m of ['insert', 'update', 'upsert', 'delete'])
        q[m] = () => {
          const r = Promise.resolve(ADMIN_BLOCK);
          const ch = {
            then: (a, b) => r.then(a, b),
            select: () => ch,
            eq: () => ch,
            single: () => ch,
            maybeSingle: () => ch,
            in: () => ch,
            match: () => ch,
          };
          return ch;
        };
    return q;
  };
}
const S = {
  session: null,
  uid: null,
  mine: [],
  leagues: {},
  myStand: {},
  active: null,
  me: null,
  league: null,
  players: [],
  requests: [],
  bans: [],
  leagueLog: [],
  myRequests: [],
  isAdmin: false,
  subj: { subjects: [], suggested: [] },
  mateSubjects: {},
  admin: null,
  byId: {},
  byTk: {},
  standings: {},
  holdings: [],
  events: [],
  trades: [],
  payouts: [],
  grades: [],
  baselines: [],
  sessions: [],
  assignments: [],
  petitions: [],
  myVotes: {},
  publicLeagues: [],
  ui: {
    range: (() => {
      try {
        return JSON.parse(localStorage.getItem('ps-range')) || '1W';
      } catch {
        return '1W';
      }
    })(),
    side: 'buy',
    qty: 1,
    board: {
      q: '',
      subject: '',
      kind: '',
      sort: 'closing',
      closed: false,
      mineOnly: true,
      sel: null,
      mode: 'view',
      got: '',
      out: null,
      newName: '',
      newSubject: '',
      newKind: 'test',
      newOut: '100',
      newLeague: null,
    },
    studyMin: 25,
  },
  chan: null,
  observers: [],
};
