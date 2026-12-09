/* ---------- KEY STATISTICS (Yahoo-style quote panel) ----------
   Each player chooses what they see. Boxes can be dragged to reorder, hidden one at a time with the eye,
   or a whole group at once. Saved on this device. */
const EYE =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const GRIP =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/></svg>';
const QGROUPS = [
  [
    'summary',
    'Summary',
    ['prev', 'open', 'dayrange', 'wkrange', 'm1range', 'allrange', 'vol', 'avgvol', 'mcap', 'lastbuy', 'lastsell'],
  ],
  ['perf', 'Performance overview', ['p1d', 'p1w', 'p1m', 'pall']],
  ['earn', 'Earnings (filed grades)', ['lastrep', 'reps30', 'avgmove', 'beat', 'streak', 'study7']],
  ['div', 'Dividends', ['divrate', 'div30', 'yield', 'lastdiv']],
  ['risk', 'Risk and valuation', ['sigma', 'beta', 'mdd', 'updays', 'rel', 'pvlist']],
  ['own', 'Ownership and trading', ['holders', 'sharesout', 'founder', 'tophold', 'trades7', 'buysell']],
  ['peers', 'Compare', ['peers', 'alsoheld']],
];
const QP_DEFAULT_HIDDEN_GROUPS = ['earn', 'div', 'risk', 'own', 'peers'];
const qpState = () => {
  const st = store.get('ps-qp') || {};
  return {
    order: st.order || {},
    hide: st.hide || {},
    ghide: st.ghide || Object.fromEntries(QP_DEFAULT_HIDDEN_GROUPS.map((g) => [g, true])),
  };
};
const qpSave = (st) => store.set('ps-qp', st);
const D = 864e5;
function qData(p) {
  const pid = p.id,
    now = Date.now(),
    d0 = bucketStart(now, '1D');
  const all = S.events.filter((e) => e.player_id === pid),
    ev = all.filter((e) => e.event !== 'study');
  const first = ev[0]?.t ?? new Date(p.created_at || now).getTime();
  const at = (t) => {
    let v = null;
    for (const e of ev) {
      if (e.t > t) break;
      v = e.new_price;
    }
    return v ?? (ev[0]?.old_price || 100);
  };
  const range = (from) => {
    const xs = [
      at(from),
      p.price,
      ...ev.filter((e) => e.t >= from).flatMap((e) => [e.old_price || e.new_price, e.new_price]),
    ].filter((v) => v != null);
    return [Math.min(...xs), Math.max(...xs)];
  };
  const tr = S.trades.filter((t) => t.stock_id === pid),
    sh = (t) => Number(t.shares) || 0;
  const holds = S.holdings.filter((h) => h.stock_id === pid && h.shares > 0),
    out = holds.reduce((a, h) => a + Number(h.shares), 0);
  const fil = ev.filter((e) => /^(filing|correction)$/.test(e.event)),
    filM = fil.map((e) => Number(e.move_pct));
  let streak = 0;
  for (let i = fil.length - 1; i >= 0; i--) {
    if (Number(fil[i].move_pct) > 0.004) streak++;
    else break;
  }
  const R = rulesOf(S.league),
    divs30 = ev.filter((e) => e.event === 'dividend' && e.t >= now - 30 * D),
    lastDiv = [...ev].reverse().find((e) => e.event === 'dividend');
  const div30 = divs30.reduce((a, e) => a + Number(e.move_pct), 0); // yields add up: % of the price at each payday
  const avgNow = S.players.length ? S.players.reduce((a, x) => a + x.price, 0) / S.players.length : p.price;
  const perf = (from) => {
    const a = at(from),
      la = leagueAvgAt(from);
    return { me: a ? (p.price / a - 1) * 100 : null, lg: la ? (avgNow / la - 1) * 100 : null };
  };
  // daily closes over the last 30 days, for beta and up days
  const days = [];
  for (let k = 30; k >= 0; k--) {
    const t = d0 - k * D + D - 1;
    if (t < first) continue;
    days.push({ s: at(Math.min(t, now)), l: leagueAvgAt(Math.min(t, now)) });
  }
  const rs = [],
    rl = [];
  for (let i = 1; i < days.length; i++) {
    if (days[i - 1].s && days[i - 1].l) {
      rs.push(days[i].s / days[i - 1].s - 1);
      rl.push(days[i].l / days[i - 1].l - 1);
    }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1),
    ml = mean(rl),
    ms = mean(rs);
  const varL = rl.reduce((a, v) => a + (v - ml) ** 2, 0),
    cov = rs.reduce((a, v, i) => a + (v - ms) * (rl[i] - ml), 0);
  let peak = 0,
    mdd = 0;
  for (const e of ev) {
    peak = Math.max(peak, e.new_price, e.old_price || 0);
    if (peak) mdd = Math.max(mdd, (peak - e.new_price) / peak);
  }
  const moved = rs.filter((r) => Math.abs(r) > 1e-9);
  const co = {};
  for (const h of holds) {
    for (const o of S.holdings.filter((x) => x.owner_id === h.owner_id && x.stock_id !== pid && x.shares > 0))
      co[o.stock_id] = (co[o.stock_id] || 0) + 1;
  }
  return {
    pid,
    now,
    d0,
    at,
    range,
    tr,
    sh,
    holds,
    out,
    fil,
    filM,
    streak,
    R,
    div30,
    divs30,
    lastDiv,
    perf,
    beta: rs.length >= 4 && varL > 0 ? cov / varL : null,
    mdd,
    moved,
    rs,
    avgNow,
    study7: all
      .filter((e) => e.event === 'study' && e.t >= now - 7 * D)
      .reduce((a, e) => a + (Number(e.minutes) || 0), 0),
    studyHidden: (p.hidden || []).includes('study'),
    peers: [...S.players]
      .filter((x) => x.id !== pid)
      .sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price))
      .slice(0, 4),
    alsoHeld: Object.entries(co)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, n]) => ({ p: S.byId[id], n }))
      .filter((x) => x.p),
  };
}
const rng = ([a, b]) => `${money(a).replace('P$', '')} – ${money(b).replace('P$', '')}`;
const signPct = (v) => (v == null || !isFinite(v) ? '–' : `<span class="${cls(v)}">${pctT(v)}</span>`);
const mcapOf = (x) => {
  const out = S.holdings.filter((h) => h.stock_id === x.id && h.shares > 0).reduce((a, h) => a + Number(h.shares), 0);
  return out * x.price;
};
const shortMoney = (v) => (isBig(v) ? 'P$' + abbr(v) : v >= 1e3 ? 'P$' + (v / 1e3).toFixed(1) + 'k' : money(v));
const QBOX = {
  prev: { t: 'Previous close', v: (q) => money(q.at(q.d0 - 1)), h: 'Price at the end of yesterday.' },
  open: { t: 'Open', v: (q) => money(q.at(q.d0)), h: 'Price when today started.' },
  dayrange: { t: "Day's range", v: (q) => rng(q.range(q.d0)) },
  wkrange: { t: '1-week range', v: (q) => rng(q.range(q.now - 7 * D)) },
  m1range: {
    t: '1-month range',
    v: (q) => rng(q.range(q.now - 30 * D)),
    h: 'Replaces the 52-week range. School terms move faster than markets.',
  },
  allrange: { t: 'Since-listing range', v: (q) => rng(q.range(0)) },
  vol: {
    t: 'Volume',
    v: (q) => num(q.tr.filter((t) => new Date(t.created_at) >= q.d0).reduce((a, t) => a + q.sh(t), 0)) + ' sh',
    h: 'Shares traded today.',
  },
  avgvol: {
    t: 'Avg. volume (7 days)',
    v: (q) =>
      num(
        Math.round(q.tr.filter((t) => new Date(t.created_at) >= q.now - 7 * D).reduce((a, t) => a + q.sh(t), 0) / 7),
      ) + ' sh',
  },
  mcap: { t: 'Market cap', v: (q) => shortMoney(q.out * S.byId[q.pid].price), h: 'Price × every share players hold.' },
  lastbuy: {
    t: 'Last buy',
    v: (q) => {
      const t = q.tr.find((t) => t.side === 'buy');
      return t ? `${money(t.price)} × ${t.shares}` : '–';
    },
    h: 'Takes the place of the bid. PeerShares has no order book.',
  },
  lastsell: {
    t: 'Last sell',
    v: (q) => {
      const t = q.tr.find((t) => t.side === 'sell');
      return t ? `${money(t.price)} × ${t.shares}` : '–';
    },
    h: 'Takes the place of the ask.',
  },
  p1d: { t: '1-day return', v: (q) => perfBox(q.perf(q.d0)) },
  p1w: { t: '1-week return', v: (q) => perfBox(q.perf(q.now - 7 * D)) },
  p1m: { t: '1-month return', v: (q) => perfBox(q.perf(q.now - 30 * D)) },
  pall: { t: 'Since listing', v: (q) => perfBox(q.perf(0)) },
  lastrep: {
    t: 'Last earnings report',
    v: (q) => (q.fil.length ? esc(dstr(q.fil[q.fil.length - 1].t)) : '–'),
    h: 'The last filed grade that moved the price.',
  },
  reps30: { t: 'Reports (30 days)', v: (q) => String(q.fil.filter((e) => e.t >= q.now - 30 * D).length) },
  avgmove: {
    t: 'Avg. earnings move',
    v: (q) => (q.filM.length ? signPct(q.filM.reduce((a, b) => a + b, 0) / q.filM.length) : '–'),
    h: 'Takes the place of EPS: what an average grade does to the price.',
  },
  beat: {
    t: 'Beat rate',
    v: (q) => (q.filM.length ? Math.round((q.filM.filter((m) => m > 0.004).length / q.filM.length) * 100) + '%' : '–'),
    h: 'Share of grades that beat their usual.',
  },
  streak: {
    t: 'Win streak',
    v: (q) => (q.streak ? `${q.streak} in a row` : '–'),
    h: 'Grades in a row that moved the price up.',
  },
  study7: { t: 'Study (7 days)', v: (q) => (q.studyHidden && !S.isAdmin ? 'Hidden' : `${q.study7} min`) },
  divrate: {
    t: 'Dividend payout',
    v: (q) => (q.R.dividend ? `${q.R.dividend}% of earnings` : 'None'),
    h: "This league's house rule. Earnings come from how strong the student is overall, so top students pay the most.",
  },
  div30: {
    t: 'Yield, last 30 days',
    v: (q) => (q.divs30.length ? q.div30.toFixed(2) + '%' : '–'),
    h: 'Every dividend paid in the last 30 days, as a share of the price on payday.',
  },
  yield: {
    t: 'Dividend yield (weekly)',
    v: (q) => {
      const p = S.byId[q.pid],
        d = Number(p.dps) || 0;
      return d > 0 && p.price ? ((d / p.price) * 100).toFixed(2) + '%' : '–';
    },
    h: "Last week's dividend ÷ today's price. A price drop raises the yield; a price spike lowers it.",
  },
  lastdiv: {
    t: 'Ex-dividend date',
    v: (q) => (q.lastDiv ? esc(dstr(q.lastDiv.t)) : 'Fridays'),
    h: 'Paid Fridays at the closing bell on shares held since Thursday. The price drops by the dividend after.',
  },
  sigma: { t: 'Volatility (σ)', v: (q) => (q.filM.length > 1 ? stdev(q.filM).toFixed(2) + '% a grade' : '–') },
  beta: {
    t: 'Beta vs. league (30 days)',
    v: (q) => (q.beta == null ? '–' : q.beta.toFixed(2)),
    h: 'Over 1 swings harder than the league average, under 1 is steadier.',
  },
  mdd: {
    t: 'Max drawdown',
    v: (q) => (q.mdd ? `<span class="down">−${pnum(q.mdd * 100)}%</span>` : '0.00%'),
    h: 'Biggest drop from a high.',
  },
  updays: {
    t: 'Up days (30 days)',
    v: (q) => (q.moved.length ? Math.round((q.moved.filter((r) => r > 0).length / q.moved.length) * 100) + '%' : '–'),
    h: 'Of the days the price moved.',
  },
  rel: {
    t: 'Price ÷ league average',
    v: (q) => (q.avgNow ? (S.byId[q.pid].price / q.avgNow).toFixed(2) + '×' : '–'),
    h: 'Takes the place of P/E. Over 1 means pricier than an average stock here.',
  },
  pvlist: {
    t: 'Price vs. listing',
    v: (q) => signPct((S.byId[q.pid].price / 100 - 1) * 100),
    h: 'Everyone lists at P$100.',
  },
  holders: {
    t: 'Shareholders',
    v: (q) => String(q.holds.filter((h) => h.owner_id !== q.pid).length),
    h: 'Players who own it, not counting the founder.',
  },
  sharesout: { t: 'Shares held', v: (q) => num(q.out) },
  founder: {
    t: 'Founder stake',
    v: (q) => {
      const f = q.holds.find((h) => h.owner_id === q.pid);
      return q.out && f ? ((f.shares / q.out) * 100).toFixed(1) + '%' : '0%';
    },
  },
  tophold: {
    t: 'Biggest holder',
    v: (q) => {
      const h = [...q.holds].sort((a, b) => b.shares - a.shares)[0];
      return h && q.out ? `${tk(S.byId[h.owner_id])} ${((h.shares / q.out) * 100).toFixed(1)}%` : '–';
    },
  },
  trades7: {
    t: 'Trades (7 days)',
    v: (q) => String(q.tr.filter((t) => new Date(t.created_at) >= q.now - 7 * D).length),
  },
  buysell: {
    t: 'Buys ÷ sells (7 days)',
    v: (q) => {
      const w = q.tr.filter((t) => new Date(t.created_at) >= q.now - 7 * D),
        b = w.filter((t) => t.side === 'buy').length,
        s = w.length - b;
      return w.length ? `${b} : ${s}` : '–';
    },
  },
  peers: {
    t: 'Similar price',
    wide: true,
    v: (q) =>
      q.peers.length
        ? `<ul class="qlist">${q.peers.map((x) => `<li><a href="${stockHref(x)}">${tk(x)}</a><span class="num">${money(x.price)}</span>${signPct(change7(x))}<span class="muted">Cap ${shortMoney(mcapOf(x))}</span></li>`).join('')}</ul>`
        : '<span class="muted">No other stocks yet.</span>',
  },
  alsoheld: {
    t: 'Shareholders also own',
    wide: true,
    v: (q) =>
      q.alsoHeld.length
        ? `<ul class="qlist">${q.alsoHeld.map(({ p: x, n }) => `<li><a href="${stockHref(x)}">${tk(x)}</a><span class="num">${money(x.price)}</span>${signPct(change7(x))}<span class="muted">${n} holder${n === 1 ? '' : 's'}</span></li>`).join('')}</ul>`
        : '<span class="muted">Nothing in common yet.</span>',
    h: 'Takes the place of “People also watch”.',
  },
};
function perfBox(r) {
  return `<div class="qperf"><span class="ql">This stock</span>${signPct(r.me)}<span class="ql">League average</span>${signPct(r.lg)}</div>`;
}
const stockHref = (x) => (H.on ? esc(hostHref(S.league.id, 'stock', x.ticker)) : '#stock-' + esc(x.ticker));
function qpOrder(st, g, ids) {
  const o = (st.order[g] || []).filter((id) => ids.includes(id));
  return [...o, ...ids.filter((id) => !o.includes(id))];
}
function qpBody(p) {
  const st = qpState();
  let q;
  try {
    q = qData(p);
  } catch (e) {
    return `<p class="muted">Couldn't work out the statistics.</p>`;
  }
  return QGROUPS.map(([g, title, ids]) => {
    const gh = !!st.ghide[g],
      order = qpOrder(st, g, ids),
      shown = order.filter((id) => !st.hide[id]),
      hidden = order.filter((id) => st.hide[id]);
    const box = (id) => {
      const B = QBOX[id];
      let v;
      try {
        v = B.v(q);
      } catch (e) {
        v = '–';
      }
      return `<div class="qb${B.wide ? ' wide' : ''}" data-qb="${id}"><div class="qh"><button type="button" class="qd" aria-label="Drag to move ${esc(B.t)}" title="Drag to move">${GRIP}</button><span class="qt">${esc(B.t)}</span><button type="button" class="qe" data-qeye="${id}" aria-label="Hide ${esc(B.t)}" title="Hide">${EYE}</button></div><div class="qv">${v}</div>${B.h ? `<div class="qn">${esc(B.h)}</div>` : ''}</div>`;
    };
    return `<div class="qg${gh ? ' off' : ''}" data-qg="${g}"><div class="qgh"><h3>${esc(title)}</h3><span class="muted">${gh ? `${ids.length} stats hidden` : `${shown.length} of ${ids.length}`}</span><button type="button" class="qe" data-qgeye="${g}" aria-pressed="${!gh}" title="${gh ? 'Show' : 'Hide'} the whole group" aria-label="${gh ? 'Show' : 'Hide'} ${esc(title)}">${gh ? EYE_OFF : EYE}</button></div>
      ${gh ? '' : `<div class="qgrid" data-qgrid="${g}">${shown.map(box).join('') || '<p class="muted" style="padding:10px">Every stat here is hidden.</p>'}</div>${hidden.length ? `<div class="qhid"><span class="muted">Hidden:</span>${hidden.map((id) => `<button type="button" class="qchip" data-qeye="${id}" title="Show">${EYE_OFF}${esc(QBOX[id].t)}</button>`).join('')}</div>` : ''}`}</div>`;
  }).join('');
}
function quoteHTML(p) {
  return `<section class="block qp" data-qp="${esc(p.id)}"><div class="qp-top"><h2>Key statistics</h2><div class="qp-tools"><button type="button" class="btn small ghost" data-qall="1">Show all</button><button type="button" class="btn small ghost" data-qall="0">Hide all</button><button type="button" class="btn small ghost" data-qreset>Reset</button></div></div>
    <p class="hint" style="margin-top:-4px">Drag a box by its handle to move it. Tap an eye to hide one stat, or the eye on a group to hide the whole group. Your layout is saved on this device.</p>
    <div class="qp-body">${qpBody(p)}</div></section>`;
}
function qpRefresh() {
  for (const el of document.querySelectorAll('.qp[data-qp]')) {
    const p = S.byId[el.dataset.qp];
    if (p) el.querySelector('.qp-body').innerHTML = qpBody(p);
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.qp [data-qeye],.qp [data-qgeye],.qp [data-qall],.qp [data-qreset]');
  if (!b) return;
  const st = qpState();
  if (b.dataset.qeye) {
    const id = b.dataset.qeye;
    if (st.hide[id]) delete st.hide[id];
    else st.hide[id] = true;
  } else if (b.dataset.qgeye) {
    const g = b.dataset.qgeye;
    if (st.ghide[g]) delete st.ghide[g];
    else st.ghide[g] = true;
  } else if (b.dataset.qall != null) {
    const on = b.dataset.qall === '1';
    st.hide = {};
    st.ghide = on ? {} : Object.fromEntries(QGROUPS.map(([g]) => [g, true]));
  } else if (b.dataset.qreset != null) {
    store.del('ps-qp');
    qpRefresh();
    return;
  }
  qpSave(st);
  qpRefresh();
});
// drag to reorder (mouse and touch), within a group
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('.qp .qd');
  if (!h) return;
  e.preventDefault();
  const box = h.closest('.qb'),
    grid = box.parentNode;
  box.classList.add('dragging');
  const move = (ev) => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.qb');
    if (!el || el === box || el.parentNode !== grid) return;
    const kids = [...grid.children];
    grid.insertBefore(box, kids.indexOf(box) < kids.indexOf(el) ? el.nextSibling : el);
  };
  const up = () => {
    box.classList.remove('dragging');
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    const st = qpState(),
      g = grid.dataset.qgrid,
      vis = [...grid.querySelectorAll('.qb')].map((x) => x.dataset.qb),
      prev = qpOrder(st, g, QGROUPS.find((x) => x[0] === g)[2]);
    st.order[g] = [...vis, ...prev.filter((id) => !vis.includes(id))];
    qpSave(st);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
});
