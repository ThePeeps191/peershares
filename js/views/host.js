/* ---------- MARKET VIEW for the site admin (read only) ----------
   Opened at index.html#host, or from the Front office. Needs a logged-in admin account
   (am_i_admin). The admin doesn't have to be in any league, so players never see them.
   The only server call is host_snapshot (supabase/host_view.sql), a STABLE read-only function,
   and nothing here calls trade, file, study, join or settings RPCs: it can look but never act. */
const H = { on: false, key: null, data: null, league: null, err: '', loading: false, q: '' };
const isHostRoute = () => /^#host(\/|$)/.test(location.hash || '');
const sameId = (a, b) => a != null && b != null && String(a) === String(b);
const hostParts = () => {
  const [, lid = '', sub = '', arg = ''] = (location.hash || '')
    .slice(1)
    .split('/')
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  return { lid, sub, arg };
};
const hostHref = (lid, sub = '', arg = '') =>
  '#host' +
  (lid != null && lid !== ''
    ? '/' + encodeURIComponent(lid) + (sub ? '/' + sub + (arg ? '/' + encodeURIComponent(arg) : '') : '')
    : '');

async function hostLoad(lid) {
  const { data, error } = await sb.rpc('host_snapshot', { p_league: lid ? String(lid) : null });
  if (error) {
    if (/could not find the function|does not exist/i.test(error.message || ''))
      throw new Error("The market view isn't set up in Supabase yet.");
    if (/admins only/i.test(error.message || '')) {
      const e = new Error('This account is not a site admin.');
      e.badKey = true;
      throw e;
    }
    throw error;
  }
  if (!data) {
    throw new Error('Nothing came back. Try Refresh.');
  }
  H.data = data;
  H.league = data.league;
  S.isAdmin = true;
  S.leagues = {};
  for (const l of data.leagues || []) S.leagues[l.id] = l;
  S.active = data.league;
  S.league = S.leagues[S.active] || null;
  await hostApplyViewAs();
}
// who the sandbox shows the league as: a spectator (default) or a chosen player
async function hostApplyViewAs() {
  const D = H.data,
    lid = D.league,
    as = (store.get('ps-admin-as') || {})[lid];
  const raw = (D.players || []).map((p) => ({ ...p, price: Number(p.price), cash: Number(p.cash) }));
  const who = raw.find((p) => sameId(p.id, as));
  S.mine = who ? [who] : [];
  S.uid = who ? who.user_id : '__admin';
  S.account = { username: who ? who.display_name : 'admin' };
  S.myStand = {};
  if (who) {
    const rows = (D.standings || []).map((x) => ({ id: x.id, nw: Number(x.net_worth) })).sort((a, b) => b.nw - a.nw),
      i = rows.findIndex((r) => r.id === who.id);
    S.myStand[lid] = { nw: rows[i]?.nw ?? who.cash, rank: i + 1, of: rows.length };
  } else S.myStand[lid] = { nw: 0, rank: 0, of: raw.length };
  await loadPersonal();
  await loadLeague();
}
function spectatorMe(L) {
  return {
    id: '__spectator',
    user_id: '__admin',
    league_id: L,
    ticker: 'ADMIN',
    display_name: 'Admin (spectator)',
    price: 0,
    cash: 0,
    hue: 45,
    icon: 'star',
    hidden: [],
  };
}
const hq = (a) => ({ data: a || [], error: null });
function hostLeagueQ() {
  const D = H.data;
  return [
    hq(D.players),
    hq(D.standings),
    hq(D.holdings),
    hq(D.events),
    hq(D.trades),
    hq([]),
    hq(D.join_requests),
    hq(D.league_bans),
    hq(D.league_log),
    hq(D.index_events),
    hq(D.index_holdings),
    hq(D.index_trades),
    hq([]),
    hq(D.lev_holdings),
    hq(D.lev_trades),
    hq(D.lev_funds),
    hq(D.lev_events),
    hq(D.bear_positions),
    hq(hostShortInt(D)),
  ];
}
function hostPersonalQ() {
  const D = H.data;
  return [
    hq([]),
    hq([]),
    hq([]),
    hq(D.assignments),
    hq(D.petitions),
    hq([]),
    { data: { subjects: [], suggested: [] }, error: null },
    hq(D.account_subjects),
  ];
}
async function hostRefresh(lid = hostParts().lid) {
  if (H.loading || !H.key) return;
  H.loading = true;
  const b = $('#hRefresh');
  if (b) {
    b.disabled = true;
    b.textContent = 'Refreshing…';
  }
  try {
    await hostLoad(lid || H.league || null);
    H.err = '';
  } catch (e) {
    H.err = msgOf(e);
    if (e.badKey) {
      H.key = null;
      H.data = null;
    } else if (H.data) toast(H.err, true, { title: "Couldn't refresh" });
  } finally {
    H.loading = false;
    if (b) {
      b.disabled = false;
      b.textContent = 'Refresh';
    }
  }
  hostRender();
}
function hostSync() {
  const { lid } = hostParts();
  if (H.key && (!H.data || (lid && !sameId(lid, H.league)))) return hostRefresh(lid);
  hostRender();
}
const hostRanked = () => S.players.map((p) => ({ p, nw: S.standings[p.id]?.nw ?? p.cash })).sort((a, b) => b.nw - a.nw);
const hostLeagueHead = (
  L,
  crumb = '',
) => `<div class="head"><p style="margin:0"><a href="#host">All leagues</a>${crumb}</p>
  <h1 style="margin-top:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="lg" style="--h:${Number(L.hue) || 0};font-size:inherit"><i style="width:.45em;height:.45em;border-radius:.12em"></i>${esc(L.name)}</span></h1>
  ${L.description ? `<p class="motto">${esc(L.description)}</p>` : ''}`;

function renderHostChrome(lid) {
  const L = lid ? S.league : null,
    lh = L?.hue ?? 222,
    ok = !!H.data;
  document.documentElement.style.setProperty('--lh', lh);
  document.documentElement.style.setProperty('--bl', lh >= 35 && lh <= 195 ? 29 : 41);
  const sel = $('#hLsel');
  sel.hidden = !ok;
  $('#hRefresh').hidden = !ok;
  $('#hNav').hidden = !ok;
  if (ok)
    sel.innerHTML =
      `<option value="">All leagues</option>` +
      (H.data.leagues || [])
        .map(
          (l) =>
            `<option value="${esc(l.id)}" ${lid && sameId(l.id, lid) ? 'selected' : ''}>${esc(l.name)} (${Number(l.members) || 0})</option>`,
        )
        .join('');
  const items = [[hostHref(''), 'All leagues', NAV[5][2]]];
  if (L)
    items.push(
      [hostHref(L.id), 'Market', NAV[0][2]],
      [hostHref(L.id, 'standings'), 'Standings', NAV[4][2]],
      [hostHref(L.id, 'activity'), 'Activity', '<path d="M3 12h4l3-8 4 16 3-8h4"/>'],
      [
        hostHref(L.id, 'tools'),
        'Admin tools',
        '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-2.4z"/>',
      ],
    );
  const { sub } = hostParts(),
    here = !lid
      ? hostHref('')
      : sub === 'standings' || sub === 'activity' || sub === 'tools'
        ? hostHref(L?.id, sub)
        : hostHref(L?.id);
  $('#hNav').innerHTML = items
    .map(
      ([h, l, ic]) =>
        `<a href="${h}" ${h === here ? 'aria-current="page"' : ''}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${l}</a>`,
    )
    .join('');
  const tape = $('#hTapeWrap');
  tape.hidden = !(L && S.players.length);
  if (!tape.hidden) {
    const news = S.events
      .filter((e) => e.event === 'filing')
      .slice(-3)
      .reverse()
      .map((e) => {
        const p = S.byId[e.player_id];
        return p
          ? `<span class="news">On the tape: <b>${esc(p.ticker)}</b>${esc(e.assignment || e.subject)} <span class="${cls(e.move_pct)}">${pct(e.move_pct)}</span></span>`
          : '';
      })
      .join('');
    const its =
      news +
      [...S.players]
        .sort((a, b) => a.ticker.localeCompare(b.ticker))
        .map((p) => {
          const m = change7(p);
          return `<span><b>${esc(p.ticker)}</b>${money(p.price)} <span class="${cls(m)}">${pct(m)}</span></span>`;
        })
        .join('');
    $('#hTape').innerHTML = its.repeat(Math.max(2, Math.ceil(12 / Math.max(1, S.players.length))) * 2);
  }
}

function hostGate() {
  return `<div class="head"><h1>Market view</h1><p>${esc(H.err || "Log in with your site admin account to see every league, stock price and player. It's read only.")}</p>
   <p><button class="btn primary" id="hLogin">${H.err ? 'Back to PeerShares' : 'Log in'}</button></p></div>`;
}
function bindHostGate() {
  $('#hLogin').onclick = () => {
    location.hash = '';
  };
}

function hostOverview() {
  const D = H.data,
    ls = D.leagues || [],
    ap = (D.all_players || []).map((p) => ({ ...p, price: Number(p.price), cash: Number(p.cash) }));
  const leagueOf = (id) => ls.find((l) => sameId(l.id, id)),
    owner = (l) => ap.find((p) => p.user_id === l.created_by && sameId(p.league_id, l.id));
  const avg = ap.length ? ap.reduce((a, p) => a + p.price, 0) / ap.length : 100,
    top = [...ap].sort((a, b) => b.price - a.price)[0];
  const accounts = new Set(ap.map((p) => p.user_id)).size,
    pub = ls.filter((l) => l.is_public).length;
  return `<div class="head"><h1>Every league, every stock</h1><p>Read only. Prices as of ${new Date(D.generated_at || Date.now()).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}; this page refreshes itself every minute.</p></div>
  <div class="widgets" data-wl="host-overview">
   <div class="w"><h3>Leagues</h3><div class="v">${ls.length}</div><div class="s muted">${pub} public · ${ls.length - pub} private</div></div>
   <div class="w"><h3>Stocks listed</h3><div class="v">${ap.length}</div><div class="s muted">from ${accounts} player${accounts === 1 ? '' : 's'}</div></div>
   <div class="w"><h3>Average price</h3><div class="v">${money(avg)}</div><div class="s ${cls(avg - 100)}">${pct((avg / 100 - 1) * 100)} vs. listing</div></div>
   <div class="w"><h3>Highest price</h3>${top ? `<div class="v">${money(top.price)}</div><div class="s">${tk(top)} <span class="muted">${esc(leagueOf(top.league_id)?.name || '')}</span></div>` : '<p class="muted">No stocks yet.</p>'}</div>
  </div>
  <section class="block"><h2>Leagues</h2>${
    ls.length
      ? `<div class="scroll"><table class="stack"><thead><tr><th>League</th><th class="n">Players</th><th>Type</th><th>Commissioner</th><th class="n">Start cash</th><th>Code</th><th>Started</th></tr></thead><tbody>
   ${ls.map((l) => `<tr class="click" data-go="${esc(hostHref(l.id))}" tabindex="0"><td>${lg(l)}</td><td class="n">${Number(l.members) || 0}</td><td>${l.is_public ? 'Public' : 'Private'}${l.require_approval ? ', approval' : ''}</td><td>${esc(owner(l)?.display_name || '–')}</td><td class="n">${money(l.start_cash)}</td><td><span class="muted">${esc(l.code || '')}</span></td><td>${l.created_at ? ago(l.created_at) : '–'}</td></tr>`).join('')}
   </tbody></table></div>`
      : '<p class="muted">No leagues yet.</p>'
  }</section>
  <section class="block"><h2>All players</h2>
   <input type="search" class="hfilter" id="hQ" value="${esc(H.q)}" placeholder="Filter by name, ticker or league" aria-label="Filter players">
   ${
     ap.length
       ? `<div class="scroll"><table class="stack"><thead><tr><th>Player</th><th>League</th><th class="n">Price</th><th class="n">Since listing</th><th class="n">Cash</th><th>Listed</th></tr></thead><tbody>
   ${[...ap]
     .sort((a, b) => b.price - a.price)
     .map((p) => {
       const L = leagueOf(p.league_id),
         ch = (p.price / 100 - 1) * 100;
       return `<tr class="click" data-go="${esc(hostHref(p.league_id, 'stock', p.ticker))}" data-q="${esc((p.display_name + ' ' + p.ticker + ' ' + (L?.name || '')).toLowerCase())}" tabindex="0"><td><div class="who">${tk(p)}<span class="nm">${esc(p.display_name)}</span></div></td><td>${L ? lg(L) : '–'}</td><td class="n price">${money(p.price)}</td><td class="n ${cls(ch)}">${pct(ch)}</td><td class="n">${money(p.cash)}</td><td>${p.created_at ? ago(p.created_at) : '–'}</td></tr>`;
     })
     .join('')}
   </tbody></table></div>`
       : '<p class="muted">Nobody has listed yet.</p>'
   }
   <p class="hint">Select a player to see their chart, holdings and trades. Raw grades are never shown, only price moves.</p></section>
`;
}

function hostMarket() {
  const L = S.league,
    ps = S.players.map((p) => ({ p, c: change7(p) }));
  const cur = {},
    idx = [];
  for (const e of evs()) {
    cur[e.player_id] = e.new_price;
    const vals = Object.values(cur);
    idx.push({ t: e.t, v: r2(vals.reduce((a, b) => a + b, 0) / vals.length), label: 'League index' });
  }
  const idxNow = ps.length ? r2(ps.reduce((a, x) => a + x.p.price, 0) / ps.length) : 100;
  const wk = idx.filter((i) => i.t <= Date.now() - 7 * 864e5),
    idxBase = wk.length ? wk[wk.length - 1].v : 100,
    idxChg = (idxNow / idxBase - 1) * 100;
  const movers = [...ps].sort((a, b) => b.c - a.c),
    gl = [
      ...movers.filter((x) => x.c > 0.004).slice(0, 3),
      ...movers
        .filter((x) => x.c < -0.004)
        .reverse()
        .slice(0, 2),
    ];
  const lead = hostRanked()[0],
    held = (id) => S.holdings.filter((h) => h.stock_id === id).reduce((a, h) => a + (h.shares || 0), 0);
  const wkTrades = S.trades.filter((t) => Date.now() - new Date(t.created_at) < 7 * 864e5).length;
  const topPx = [...ps].sort((a, b) => b.p.price - a.p.price)[0];
  const topGain = movers.filter((x) => x.c > 0.004).slice(0, 4),
    topLose = movers
      .filter((x) => x.c < -0.004)
      .reverse()
      .slice(0, 3);
  const gainRow = (arr, empty) =>
    arr.length
      ? `<div class="gg" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px">${arr.map(({ p, c }) => `<a href="${esc(hostHref(L.id, 'stock', p.ticker))}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:6px 8px;border:1px solid var(--line,#26272b);border-radius:10px;min-width:0">${tk(p)}<span class="pill ${cls(c)}">${pct(c)}</span></a>`).join('')}</div>`
      : `<p class="hint">${empty}</p>`;
  const rows = [...ps]
    .sort((a, b) => b.p.price - a.p.price)
    .map(
      ({ p, c }) => `<tr class="click" data-go="${esc(hostHref(L.id, 'stock', p.ticker))}" tabindex="0">
    <td><div class="who">${tk(p)}<span class="nm">${esc(p.display_name)}</span></div></td><td class="hide-s">${spark(p.id, cls(c) === 'flat' ? 'mute' : cls(c))}</td>
    <td class="n price">${money(p.price)}</td><td class="n ${cls(c)}">${pct(c)}</td><td class="n hide-s">${held(p.id) || '–'}</td><td class="n hide-s">${money(S.standings[p.id]?.nw)}</td></tr>`,
    )
    .join('');
  return `${hostLeagueHead(L)}<p>${ps.length} stock${ps.length === 1 ? '' : 's'} · <span class="tag">${L.is_public ? 'Public' : 'Private'}</span> <span class="tag">${money(L.start_cash)} start</span></p></div>
  <div class="widgets" data-wl="host-market">
   <div class="w wide"><h3>Leading by net worth</h3>${
     lead
       ? `<div class="v" style="white-space:normal;overflow-wrap:anywhere">${money(lead.nw)}</div><div class="s">${tk(lead.p)} <span class="muted">${esc(lead.p.display_name)}</span></div>${(() => {
           const ret = (lead.nw / startNW(L) - 1) * 100;
           return `<div class="s ${cls(ret)}">${pct(ret)} total return</div>`;
         })()}`
       : '<p class="muted">No players yet.</p>'
   }</div>
   <div class="w wide gain" data-size="l"><h3>Top gainers <span class="muted" style="font-weight:500">· 7 days</span></h3>${gainRow(topGain, 'No gainers this week.')}</div>
   <div class="w wide"><h3>Leading by stock price</h3>${topPx ? `<div class="v" style="white-space:normal;overflow-wrap:anywhere">${money(topPx.p.price)}</div><div class="s">${tk(topPx.p)} <span class="muted">${esc(topPx.p.display_name)}</span></div><div class="s ${cls(topPx.c)}">${pct(topPx.c)} this week</div>` : '<p class="muted">No players yet.</p>'}</div>
   <div class="w full"><h3>League index</h3><div style="display:flex;gap:14px;align-items:baseline;flex-wrap:wrap"><div class="v">${money(idxNow)}</div><div class="s ${cls(idxChg)}">${pct(idxChg)} this week</div><a class="btn small" href="${esc(hostHref(L.id, 'index'))}" style="margin-left:auto">Open the index</a></div>
    ${idx.length > 1 ? chartFig(idx, 150, 'League index over time') : '<p class="hint">The average price of every stock. It starts moving once someone files a grade.</p>'}</div>

  </div>
  ${heatmapHTML((p) => esc(hostHref(L.id, 'stock', p.ticker)))}
  ${levTableHTML(true)}
  <section class="block"><h2>All stocks</h2>${
    rows
      ? `<div class="scroll"><table>
   <thead><tr><th>Player</th><th class="hide-s">Trend</th><th class="n">Price</th><th class="n">7 days</th><th class="n hide-s">Shares held</th><th class="n hide-s">Net worth</th></tr></thead>
   <tbody>${rows}</tbody></table></div><p class="hint">Select a stock to see its chart, holdings and trades.</p>`
      : '<p class="muted">Nobody has listed in this league yet.</p>'
  }</section>`;
}

function hostIndex() {
  const L = S.league,
    p = idxPseudo(),
    pts = idxPts(),
    c = idxChange7(),
    all = (p.price / 100 - 1) * 100;
  const steps = pts.slice(1).reverse().slice(0, 25);
  const contrib = {};
  for (const x of pts.slice(1)) {
    const tkr = (x.label || '').split(' ')[0];
    if (!contrib[tkr]) contrib[tkr] = 0;
    contrib[tkr] += x.m || 0;
  }
  const top = Object.entries(contrib)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 10);
  return `<div class="head"><p style="margin:0"><a href="#host">All leagues</a> / <a href="${esc(hostHref(L.id))}">${esc(L.name)}</a> / League index</p>
    <h1 style="margin-top:8px">League index</h1><p>The average price of every stock in ${esc(L.name)}. Every time a stock moves, the index moves by its share of that move.</p></div>
  <div class="stat"><div>Level<b>${money(p.price)}</b></div><div>7 days<b class="${cls(c)}">${pct(c)}</b></div><div>Since it opened<b class="${cls(all)}">${pct(all)}</b></div><div>Stocks in it<b>${S.players.length}</b></div></div>
  ${statsStrip(p)}${pcHTML(IDX, 'League index chart')}
  <p class="hint">Each candle shows where the index opened, went highest and lowest, and closed. Dots mark moves caused by a stock in the league.</p>
  <div class="grid2" style="margin-top:10px">
   <section class="block"><h2>Recent moves</h2>${steps.length ? `<ul class="list">${steps.map((x) => `<li><span>${esc(x.label)}</span><span class="num muted" style="margin-left:auto">${esc(ago(x.t))}</span></li>`).join('')}</ul>` : '<p class="muted">No moves yet.</p>'}</section>
   <section class="block"><h2>Biggest drivers</h2>${
     top.length
       ? `<ul class="list">${top
           .map(([t, m]) => {
             const sp = S.byTk[t];
             return `<li>${sp ? `<a href="${esc(hostHref(L.id, 'stock', t))}" style="text-decoration:none;color:inherit" class="who">${tk(sp)}<span class="nm">${esc(sp.display_name)}</span></a>` : `<span>${esc(t)}</span>`}<span class="pill ${cls(m)}" style="margin-left:auto">${pctT(m)}</span></li>`;
           })
           .join('')}</ul><p class="hint">Total index points each stock has added or taken away.</p>`
       : '<p class="muted">No moves yet.</p>'
   }</section>
  </div>`;
}
function hostLev(id) {
  id = Number(id);
  const f = S.levById?.[id];
  if (!f)
    return `<div class="head"><h1>That leveraged fund isn't here</h1><p><a href="${esc(hostHref(S.league.id))}">Back to the market</a></p></div>`;
  const pid = 'LEV:' + id;
  const L = S.league,
    p = levPseudoOf(pid),
    c = levChangeOf(id),
    all = (f.price / 100 - 1) * 100,
    link = (s) => esc(hostHref(L.id, 'stock', s.ticker));
  const holders = (S.levPos || []).filter((x) => x.fund_id === id && x.shares > 0).sort((a, b) => b.shares - a.shares),
    tot = holders.reduce((a, x) => a + x.shares, 0),
    recent = (S.levTrades || []).filter((t) => t.fund_id === id).slice(0, 25);
  return `<div class="head"><p style="margin:0"><a href="#host">All leagues</a> / <a href="${esc(hostHref(L.id))}">${esc(L.name)}</a> / ${esc(f.name)}</p>
    <h1 style="margin-top:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">${levChip(f)} ${esc(f.name)} ${f.open ? '' : '<span class="tag off">Closed</span>'}</h1>
    <p>Moves ${fmtMult(f.mult)} times as much as ${esc(levWhat(f))}, both ways. Never below P$5. Listed ${esc(ago(f.created_at))}${f.creator_player && S.byId[f.creator_player] ? ` by ${esc(S.byId[f.creator_player].ticker)}` : ''}.</p></div>
  <div class="stat"><div>Price<b>${money(f.price)}</b></div><div>7 days<b class="${cls(c)}">${pct(c)}</b></div><div>Since listing<b class="${cls(all)}">${pct(all)}</b></div><div>Shares held<b>${tot}</b></div></div>
  ${statsStrip(p)}${pcHTML(pid, f.name + ' chart')}
  <div class="grid2" style="margin-top:10px">
   <section class="block"><h2>Recent 3X trades</h2>${
     recent.length
       ? `<ul class="list">${recent
           .map((t) => {
             const o = S.byId[t.player_id];
             return `<li>${o ? `<a href="${link(o)}" style="text-decoration:none;color:inherit" class="who">${tk(o)}</a>` : ''}<span>${t.side === 'buy' ? 'Bought' : 'Sold'} ${t.shares} @ ${money(t.price)}</span><span class="num muted" style="margin-left:auto">${esc(ago(t.created_at))}</span></li>`;
           })
           .join('')}</ul>`
       : '<p class="muted">No trades yet.</p>'
   }</section>
   <section class="block"><h2>Who holds it</h2>${
     holders.length
       ? `<ul class="list">${holders
           .map((x) => {
             const o = S.byId[x.owner_id];
             return `<li><a href="${link(o)}" style="text-decoration:none;color:inherit" class="who">${tk(o)}<span>${esc(o?.display_name)}</span></a><span class="num" style="margin-left:auto">${x.shares} sh</span></li>`;
           })
           .join('')}</ul>`
       : '<p class="muted">Nobody owns it yet.</p>'
   }</section>
  </div>`;
}
function hostStock(ticker) {
  const L = S.league,
    p = S.byTk[ticker];
  if (!p)
    return `<div class="head"><h1>No stock called ${esc(ticker)} in ${esc(L.name)}</h1><p><a href="${esc(hostHref(L.id))}">Back to the market</a></p></div>`;
  const ev = S.events.filter((e) => e.player_id === p.id),
    c = change7(p),
    all = (p.price / 100 - 1) * 100;
  const pts = ev
    .filter((e) => e.event !== 'study')
    .map((e) => ({
      t: e.t,
      v: e.new_price,
      label: eventLabel(e),
      m: /^(filing|correction)$/.test(e.event) ? e.move_pct : undefined,
    }));
  const holders = S.holdings.filter((h) => h.stock_id === p.id && h.shares > 0).sort((a, b) => b.shares - a.shares),
    totalSh = holders.reduce((a, h) => a + h.shares, 0);
  const reports = ev
      .filter((e) => !isMarketEv(e))
      .reverse()
      .slice(0, 25),
    ranked = hostRanked(),
    rank = ranked.findIndex((r) => r.p.id === p.id) + 1;
  const st = S.standings[p.id] || { cash: p.cash, stock: 0, nw: p.cash },
    ret = (st.nw / startNW(L) - 1) * 100;
  const owns = S.holdings
    .filter((h) => h.owner_id === p.id && h.shares > 0 && S.byId[h.stock_id])
    .map((h) => {
      const s = S.byId[h.stock_id],
        val = h.shares * s.price;
      return { h, s, val, pl: val - h.cost };
    })
    .sort((a, b) => b.val - a.val);
  const trades = S.trades.filter((t) => t.player_id === p.id).slice(0, 15),
    link = (s) => esc(hostHref(L.id, 'stock', s.ticker));
  return `<div class="head"><p style="margin:0"><a href="#host">All leagues</a> / <a href="${esc(hostHref(L.id))}">${esc(L.name)}</a> / ${esc(p.ticker)}</p>
    <h1 style="margin-top:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">${tk(p)} ${esc(p.display_name)}</h1>
    ${p.motto ? `<p class="motto">“${esc(p.motto)}”</p>` : ''}
    ${hiddenList(p).length ? `<p class="hint">${LOCK}<b>${esc(p.display_name)} has ${esc(andJoin(hiddenList(p)))} hidden</b> from other players. As admin you see everything below.</p>` : ''}</div>
  <div class="grid2">
   <div><div class="stat"><div>Price<b>${money(p.price)}</b></div><div>7 days<b class="${cls(c)}">${pct(c)}</b></div><div>Since listing<b class="${cls(all)}">${pct(all)}</b></div><div>Shares held<b>${totalSh}</b></div></div>
    ${statsStrip(p)}${pcHTML(p.id, p.ticker + ' price chart')}
    <p class="hint">Each candle shows where the price opened, went highest and lowest, and closed. Dots under a candle are filed grades. Raw grades stay private.</p></div>
   <div style="display:grid;gap:16px;align-content:start">${hostTradePanel(p)}<div class="panel"><h2>${esc(p.display_name)}'s book</h2>
    <div class="stat"><div>Net worth<b>${money(st.nw)}</b></div><div>Return<b class="${cls(ret)}">${pct(ret)}</b></div><div>Rank<b>${rank ? ord(rank) : '–'} of ${ranked.length}</b></div></div>
    <div class="stat"><div>Cash<b>${money(st.cash)}</b></div><div>In stocks<b>${money(st.stock)}</b></div></div>
    <h3 style="margin-top:14px">Holdings</h3>${owns.length ? `<ul class="list">${owns.map(({ h, s, val, pl }) => `<li><a href="${link(s)}" style="text-decoration:none;color:inherit" class="who">${tk(s)}</a><span class="num muted">${h.shares} sh</span><span class="num" style="margin-left:auto">${money(val)}</span><span class="pill ${cls(pl)}">${pl >= 0 ? '+' : '−'}${money(Math.abs(pl))}</span></li>`).join('')}</ul>` : '<p class="muted">Doesn\'t own any stocks.</p>'}</div></div>
  </div>
  ${quoteHTML(p)}
  <div class="grid2" style="margin-top:10px">
   <section class="block"><h2>Earnings reports</h2>${reports.length ? `<ul class="list">${reports.map(reportHTML).join('')}</ul>` : '<p class="muted">No reports yet.</p>'}</section>
   <section class="block"><h2>Shareholders</h2>${
     holders.length
       ? `<ul class="list">${holders
           .map((x) => {
             const o = S.byId[x.owner_id];
             return `<li><a href="${link(o)}" style="text-decoration:none;color:inherit" class="who">${tk(o)}<span>${esc(o?.display_name)}</span></a><span class="num" style="margin-left:auto">${x.shares} sh</span></li>`;
           })
           .join('')}</ul>`
       : '<p class="muted">Nobody owns this yet.</p>'
   }</section>
  </div>
  ${ownershipHTML(p)}
  <section class="block"><h2>${esc(p.ticker)}'s trades</h2>${trades.length ? `<ul class="list">${trades.map((t) => `<li class="trade"><div class="grow">${slipHTML(t)}</div></li>`).join('')}</ul>` : '<p class="muted">No trades yet.</p>'}</section>`;
}

function hostStandings() {
  const L = S.league,
    rows = hostRanked(),
    boss = S.players.find((p) => p.user_id === L.created_by);
  return `${hostLeagueHead(L, ` / ${esc(L.name)}`)}<p>Everyone started at ${money(startNW(L))}.</p></div>
  <div class="grid2">
   <section>${
     rows.length
       ? `<div class="scroll"><table class="stack"><thead><tr><th class="n">Rank</th><th>Player</th><th class="n">Net worth</th><th class="n">Cash</th><th class="n">In stocks</th><th class="n">Return</th></tr></thead><tbody>
    ${rows
      .map((r, i) => {
        const st = S.standings[r.p.id] || {},
          ret = (r.nw / startNW(L) - 1) * 100;
        return `<tr class="click" data-go="${esc(hostHref(L.id, 'stock', r.p.ticker))}" tabindex="0"><td class="n"><b>${i + 1}</b></td><td><div class="who">${tk(r.p)}<span class="nm">${esc(r.p.display_name)}</span>${lockTag(r.p)}</div></td><td class="n">${money(r.nw)}</td><td class="n">${money(st.cash)}</td><td class="n">${money(st.stock)}</td><td class="n ${cls(ret)}">${pct(ret)}</td></tr>`;
      })
      .join('')}
   </tbody></table></div>`
       : '<p class="muted">No players yet.</p>'
   }</section>
   <div class="panel"><h2>League details</h2>
    <p><span class="tag">${L.is_public ? 'Public' : 'Private'}</span> ${L.require_approval ? '<span class="tag">Approval to join</span>' : ''} ${boss ? `<span class="tag">Run by ${esc(boss.display_name)}</span>` : ''}</p>
    <h3 style="margin-top:14px">Invite code</h3><div class="big" style="letter-spacing:.08em">${esc(L.code || '–')}</div>
    <p class="hint">Starting cash ${money(L.start_cash)}${L.created_at ? ` · started ${esc(dstr(L.created_at))}` : ''}.</p></div>
  </div>`;
}

function hostActivity() {
  const L = S.league;
  const feed = [
    ...S.events
      .filter((e) => !isMarketEv(e))
      .slice(-120)
      .map((e) => ({ t: e.t, e })),
    ...S.trades.slice(0, 120).map((t) => ({ t: new Date(t.created_at).getTime(), tr: t })),
  ]
    .sort((a, b) => b.t - a.t)
    .slice(0, 100);
  const items = feed
    .map((x) => {
      let p, title, body;
      if (x.e) {
        const e = x.e;
        p = S.byId[e.player_id];
        if (!p) return '';
        title =
          e.event === 'ipo'
            ? `${esc(p.display_name)} listed`
            : e.event === 'baseline'
              ? `${esc(p.display_name)} set a ${esc(e.subject)} baseline`
              : e.event === 'study'
                ? `${esc(p.display_name)} finished a study session`
                : e.event === 'correction'
                  ? `${esc(p.display_name)}'s ${esc(e.assignment || e.subject)} was corrected`
                  : e.event === 'dividend'
                    ? `${esc(p.display_name)} paid a dividend`
                    : `${esc(p.display_name)} filed ${esc(e.assignment || e.subject + ' ' + String(KIND[e.kind] || '').toLowerCase())}`;
        body =
          e.event === 'ipo'
            ? 'Opened at P$100.00'
            : e.event === 'baseline'
              ? e.assignment
                ? esc(e.assignment)
                : 'First mark in this subject'
              : e.event === 'study'
                ? `${Number(e.minutes)} minutes of focus`
                : e.event === 'dividend'
                  ? `${divYield(e)} to shareholders · now ${money(e.new_price)}`
                  : `<span class="${cls(e.move_pct)}">${pct(e.move_pct)}</span> · now ${money(e.new_price)}`;
        return `<li>${tk(p)}<div class="grow"><b>${title}</b><span class="muted">${body}</span></div><span class="when">${ago(e.created_at)}</span></li>`;
      }
      const t = x.tr,
        a = S.byId[t.player_id],
        s = S.byId[t.stock_id];
      if (!a || !s) return '';
      return `<li class="trade">${tk(a)}<div class="grow"><b>${esc(a.display_name)} ${t.side === 'buy' ? 'bought' : 'sold'} ${esc(s.display_name)}</b>${slipHTML(t)}</div></li>`;
    })
    .join('');
  return `${hostLeagueHead(L, ` / ${esc(L.name)}`)}<p>Filings, study sessions and trades, newest first.</p></div>
  <section class="block" style="margin-top:18px">${items ? `<ul class="list feed">${items}</ul>` : '<p class="muted">Nothing has happened yet.</p>'}</section>`;
}

function hostRender() {
  const { lid, sub } = hostParts();
  document.body.classList.add('adminmode');
  // inside a league: the real player app, fed by the admin snapshot, with every write blocked
  if (H.key && H.data && lid && sub !== 'tools' && S.league && sameId(S.league.id, lid)) {
    for (const o of S.observers) o.disconnect();
    S.observers = [];
    show('app');
    const bar = $('#adminBar');
    bar.hidden = false;
    const as = (store.get('ps-admin-as') || {})[lid] || '';
    $('#abAs').innerHTML =
      `<option value="">Spectator (no player)</option>` +
      [...S.players]
        .sort((a, b) => a.ticker.localeCompare(b.ticker))
        .map(
          (p) =>
            `<option value="${esc(p.id)}" ${sameId(p.id, as) ? 'selected' : ''}>View as ${esc(p.ticker)} · ${esc(p.display_name)}</option>`,
        )
        .join('');
    $('#abTools').href = hostHref(lid, 'tools');
    S.mine = [...(S.mine || []).filter((p) => p.league_id === lid)];
    const allL = (H.data.leagues || []).map((l) => ({ league_id: l.id }));
    const keepMine = S.mine;
    S.mine = allL;
    renderChrome();
    S.mine = keepMine;
    renderView();
    return;
  }
  $('#adminBar').hidden = true;
  show('host');
  hostRenderClassic();
}
function hostRenderClassic() {
  const { lid, sub, arg } = hostParts();
  renderHostChrome(lid);
  for (const o of S.observers) o.disconnect();
  S.observers = [];
  const v = $('#hView');
  if (!H.key || !H.data) {
    v.innerHTML = hostGate();
    bindHostGate();
    return;
  }
  if (!lid) v.innerHTML = hostOverview();
  else if (!S.league || !sameId(S.league.id, lid))
    v.innerHTML = `<div class="head"><h1>That league isn't here anymore</h1><p><a href="#host">Back to all leagues</a></p></div>`;
  else
    v.innerHTML =
      sub === 'tools'
        ? viewAdminLeague(S.league.id)
        : sub === 'stock'
          ? hostStock(arg)
          : sub === 'index'
            ? hostIndex()
            : sub === 'lev'
              ? hostLev(arg)
              : sub === 'standings'
                ? hostStandings()
                : sub === 'activity'
                  ? hostActivity()
                  : hostMarket();
  for (const t of v.querySelectorAll('table.stack')) {
    const hs = [...t.querySelectorAll('thead th')].map((th) => th.textContent);
    for (const tr of t.querySelectorAll('tbody tr')) [...tr.cells].forEach((c, i) => (c.dataset.l = hs[i] || ''));
  }
  mountCharts();
  enhanceTables(v);
  for (const tr of v.querySelectorAll('[data-go]')) {
    tr.onclick = () => (location.hash = tr.dataset.go);
    tr.onkeydown = (e) => {
      if (e.key === 'Enter') location.hash = tr.dataset.go;
    };
  }
  const q = $('#hQ');
  if (q) {
    const apply = () => {
      const s = H.q.trim().toLowerCase();
      for (const tr of v.querySelectorAll('tr[data-q]')) tr.hidden = !!s && !tr.dataset.q.includes(s);
    };
    q.oninput = () => {
      H.q = q.value;
      apply();
    };
    apply();
  }
  if (lid && S.league && sameId(S.league.id, lid)) {
    if (sub === 'tools') bindAdminLeague(S.league.id);
    if (sub === 'stock') bindHostTrade(arg);
  }
}
/* look-only trade panel: same controls players see, but no order is ever sent */
function hostTradePanel(p) {
  const side = H.side || 'buy';
  return `<div class="panel"><h2>Trade ${esc(p.ticker)}</h2>
    <div class="tabs" role="tablist" style="margin-top:8px"><button type="button" role="tab" data-hside="buy" aria-selected="${side === 'buy'}">Buy</button><button type="button" role="tab" data-hside="sell" aria-selected="${side === 'sell'}">Sell</button></div>
    <label for="hqty">Shares</label>
    <div style="display:flex;gap:8px"><button type="button" class="btn ghost" data-hq="-1" aria-label="One fewer"><svg class="ic" viewBox="0 0 24 24" style="margin:0"><path d="M5 12h14"/></svg></button><input type="number" id="hqty" min="1" max="1000" step="1" value="1" inputmode="numeric"><button type="button" class="btn ghost" data-hq="1" aria-label="One more"><svg class="ic" viewBox="0 0 24 24" style="margin:0"><path d="M5 12h14M12 5v14"/></svg></button><button type="button" class="btn ghost" data-hq="max">Max</button></div>
    <div class="stat" style="margin:16px 0 4px"><div>Total<b id="hTotal">${money(p.price)}</b></div></div>
    <button class="btn ${side}" id="hGo" style="width:100%;margin-top:10px" disabled>${side === 'buy' ? 'Buy' : 'Sell'} 1 ${esc(p.ticker)}</button>
    <p class="hint">Admin view: this is what players see. Orders are turned off here, so nothing is ever placed.</p></div>`;
}
function bindHostTrade(ticker) {
  const p = S.byTk[ticker],
    q = $('#hqty');
  if (!p || !q) return;
  const upd = () => {
    const n = Math.max(0, Math.floor(Number(q.value)) || 0);
    $('#hTotal').textContent = money(r2(n * p.price));
    $('#hGo').textContent = `${(H.side || 'buy') === 'buy' ? 'Buy' : 'Sell'} ${n} ${p.ticker}`;
  };
  q.addEventListener('input', upd);
  for (const b of document.querySelectorAll('[data-hq]'))
    b.onclick = () => {
      const v = b.dataset.hq;
      q.value = v === 'max' ? 1000 : Math.max(1, (Math.floor(Number(q.value)) || 0) + Number(v));
      upd();
    };
  for (const b of document.querySelectorAll('[data-hside]'))
    b.onclick = () => {
      H.side = b.dataset.hside;
      hostRender();
    };
}
async function hostStart() {
  H.on = true;
  show('host');
  document.title = 'PeerShares · Market view';
  $('#hLsel').addEventListener('change', (e) => {
    location.hash = e.target.value ? hostHref(e.target.value) : '#host';
  });
  $('#hRefresh').onclick = () => hostRefresh();
  $('#hExit').onclick = () => {
    H.leaving = true;
    location.hash = '#admin';
  };
  $('#abExit').onclick = () => {
    H.leaving = true;
    location.hash = '#admin';
  };
  $('#abRefresh').onclick = () => hostRefresh();
  $('#abAs').addEventListener('change', async (e) => {
    const m = store.get('ps-admin-as') || {};
    m[H.league] = e.target.value;
    store.set('ps-admin-as', m);
    await hostApplyViewAs();
    hostRender();
  });
  let session = null;
  try {
    session = (await sb.auth.getSession()).data.session;
  } catch (e) {}
  H.key = session ? true : null;
  if (H.key) hostRefresh();
  else hostRender();
  setInterval(() => {
    const a = document.activeElement,
      dlgOpen = [...document.querySelectorAll('dialog')].some((d) => d.open);
    if (
      document.visibilityState === 'visible' &&
      H.key &&
      H.data &&
      !dlgOpen &&
      !(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName))
    )
      hostRefresh();
  }, 30000);
}
