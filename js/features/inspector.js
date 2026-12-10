/* ===== admin: player inspector ===== */
(() => {
  const isHost = () => typeof H !== 'undefined' && H.on && !!H.data;
  const lid = () => (isHost() ? H.data.league : S.active);
  function staffCheck() {
    if (isHost() || !S.league || !S.active || !S.me) return;
    const L = S.league,
      k = S.active + '|' + !!L.staff_inspect + '|' + regPreset(L);
    if (S.inspectKey === k) return;
    S.inspectKey = k;
    S.inspectOK = false;
    if (!L.staff_inspect || !/^(strict|fair)$/.test(regPreset(L))) return;
    sb.rpc('can_inspect', { p_league: S.active }).then(({ data }) => {
      if (S.inspectKey === k) {
        S.inspectOK = data === true;
        if (S.inspectOK) wrap();
      }
    });
  }
  const on = () =>
    !!S.players?.length &&
    (isHost() || (S.inspectOK === true && !!S.league?.staff_inspect && /^(strict|fair)$/.test(regPreset(S.league))));
  const dt = (ms) =>
    new Date(ms).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const tms = (x) => (typeof x === 'number' ? x : new Date(x).getTime());
  const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let reCache = null,
    reKey = '';
  function nameRe() {
    const ps = S.players.filter((p) => p.display_name && String(p.display_name).length >= 3),
      key = ps.map((p) => p.id + p.display_name).join('|');
    if (key !== reKey) {
      reKey = key;
      const byName = {};
      ps.forEach((p) => (byName[String(p.display_name)] = p.id));
      const names = Object.keys(byName).sort((a, b) => b.length - a.length);
      reCache = names.length
        ? { re: new RegExp('(^|[^\\w@])(' + names.map(rx).join('|') + ')(?![\\w])', 'g'), byName }
        : null;
    }
    return reCache;
  }
  const SKIP =
    'script,style,input,textarea,select,option,button,#fb,.pi-top,.pi-nav,.wl-sheet,.pi-name,.tk,svg,.pc-leg,.adminbar,code';
  function wrap() {
    if (!on()) {
      document.querySelectorAll('span.pi-name').forEach((x) => x.replaceWith(x.textContent));
      return;
    }
    const R = nameRe();
    if (!R) return;
    for (const root of [
      document.getElementById('host'),
      document.getElementById('app'),
      document.querySelector('.pi-sheet'),
    ]) {
      if (!root || root.hidden) continue;
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) =>
            !n.nodeValue.trim() || n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
        }),
        list = [];
      while (tw.nextNode()) list.push(tw.currentNode);
      for (const n of list) {
        const v = n.nodeValue;
        R.re.lastIndex = 0;
        if (!R.re.test(v)) continue;
        R.re.lastIndex = 0;
        const f = document.createDocumentFragment();
        let last = 0,
          m;
        while ((m = R.re.exec(v))) {
          const st = m.index + m[1].length;
          f.append(v.slice(last, st));
          const sp = document.createElement('span');
          sp.className = 'pi-name';
          sp.dataset.pid = R.byName[m[2]];
          sp.textContent = m[2];
          sp.title = 'Open player report';
          sp.tabIndex = 0;
          f.append(sp);
          last = st + m[2].length;
        }
        f.append(v.slice(last));
        n.replaceWith(f);
      }
    }
  }
  let q = 0;
  new MutationObserver(() => {
    if (!q)
      q = requestAnimationFrame(() => {
        q = 0;
        try {
          staffCheck();
        } catch (e) {}
        wrap();
      });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  const act = (ev) => {
    const s = ev.target.closest?.('.pi-name');
    if (!s || !on()) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    openPI(s.dataset.pid);
  };
  document.addEventListener('click', act, true);
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Enter' && ev.target.classList?.contains('pi-name')) act(ev);
      if (ev.key === 'Escape') document.querySelector('.pi-sheet')?.remove();
    },
    true,
  );
  addEventListener('hashchange', () => document.querySelector('.pi-sheet')?.remove());

  function bars(items, { fmt = (v) => v, signed = false, h = 170 } = {}) {
    if (!items.length) return '<p class="empty">Nothing to chart yet.</p>';
    const W = 600,
      pad = 26,
      mx = Math.max(...items.map((i) => Math.abs(i.v)), 1),
      bw = Math.max(2, ((W - pad * 2) / items.length) * 0.7),
      step = (W - pad * 2) / items.length,
      zero = signed ? h / 2 : h - 22,
      sc = signed ? (h / 2 - 14) / mx : (h - 36) / mx;
    return `<svg class="bar" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none"><line x1="${pad}" x2="${W - pad}" y1="${zero}" y2="${zero}" stroke="#333"/>${items
      .map((it, i) => {
        const x = pad + i * step + (step - bw) / 2,
          bh = Math.abs(it.v) * sc,
          y = it.v >= 0 ? zero - bh : zero;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bh).toFixed(1)}" rx="2" fill="${it.c || (it.v >= 0 ? '#30d158' : '#ff453a')}"><title>${esc(it.l)}: ${esc(fmt(it.v))}</title></rect>`;
      })
      .join('')}
    <text x="${pad}" y="12" fill="#888" font-size="11">${esc(fmt(signed ? mx : mx))}</text>${signed ? `<text x="${pad}" y="${h - 2}" fill="#888" font-size="11">${esc(fmt(-mx))}</text>` : ''}</svg>`;
  }

  function analyze(p) {
    const id = p.id,
      now = Date.now(),
      nw = S.standings[id]?.nw ?? p.cash;
    const trades = S.trades
      .filter((t) => t.player_id === id)
      .map((t) => ({ ...t, t: tms(t.created_at) }))
      .sort((a, b) => a.t - b.t);
    const filings = S.events.filter((e) => e.player_id === id && /^(filing|correction)$/.test(e.event));
    const allFil = S.events.filter((e) => e.event === 'filing');
    const sus = [],
      susT = new Map(),
      add = (t, sev, rule, detail, tr, ev, ch) => {
        sus.push({
          t,
          sev,
          rule,
          detail,
          ev: ev || { trades: tr ? [tr] : [], events: [] },
          cheat: ch || { events: [], trades: tr ? [tr.id] : [] },
        });
        if (tr) susT.set(tr.id, (susT.get(tr.id) || []).concat(rule));
      };
    filings.forEach((e) => {
      if (e.event === 'correction')
        add(
          e.t,
          'med',
          'Grade corrected',
          `${esc(e.subject || '')} ${esc(e.assignment || '')}: ${pct(e.move_pct)} (${money(e.old_price)} → ${money(e.new_price)})`,
          null,
          { events: filings.filter((x) => x.subject === e.subject && Math.abs(x.t - e.t) <= 7 * 864e5), trades: [] },
          { events: [e.id], trades: [] },
        );
      else if (Math.abs(e.move_pct) >= 20)
        add(
          e.t,
          Math.abs(e.move_pct) >= 40 ? 'high' : 'med',
          'Huge filing move',
          `${esc(e.subject || '')} ${esc(e.assignment || '')} moved the stock ${pct(e.move_pct)}`,
          null,
          { events: [e], trades: trades.filter((x) => x.stock_id === e.player_id && Math.abs(x.t - e.t) <= 36e5) },
          { events: [e.id], trades: [] },
        );
    });
    const fl = filings.filter((e) => e.event === 'filing');
    for (let i = 0; i + 2 < fl.length; i++)
      if (fl[i + 2].t - fl[i].t <= 36e5) {
        let j = i + 2;
        while (j + 1 < fl.length && fl[j + 1].t - fl[i].t <= 36e5) j++;
        const grp = fl.slice(i, j + 1);
        add(
          fl[i].t,
          'med',
          'Rapid filings',
          `${grp.length} grades filed within an hour (${dt(fl[i].t)} – ${dt(fl[j].t)})`,
          null,
          { events: grp, trades: trades.filter((x) => x.t >= fl[i].t - 36e5 && x.t <= fl[j].t + 36e5) },
          { events: grp.map((x) => x.id), trades: [] },
        );
        i = j;
      }
    trades.forEach((t) => {
      const s = S.byId[t.stock_id];
      if (!s) return;
      if (t.stock_id === id)
        add(
          t.t,
          'med',
          'Traded own stock',
          `${t.side === 'buy' ? 'Bought' : 'Sold'} ${t.shares} of own stock at ${money(t.price)}`,
          t,
        );
      if (t.side === 'buy') {
        const f = allFil.find(
          (e) => e.player_id === t.stock_id && e.t > t.t && e.t - t.t <= 30 * 6e4 && e.move_pct > 0,
        );
        if (f)
          add(
            t.t,
            t.stock_id === id ? 'high' : 'med',
            'Bought right before a filing',
            `Bought ${t.shares} ${esc(s.ticker)} ${Math.round((f.t - t.t) / 6e4)} min before ${esc(s.ticker)} filed a ${pct(f.move_pct)} grade`,
            t,
            { trades: trades.filter((x) => x.stock_id === t.stock_id && Math.abs(x.t - t.t) <= 2 * 36e5), events: [f] },
          );
      }
      if (t.side === 'sell') {
        const b = trades.find(
          (x) =>
            x.side === 'buy' && x.stock_id === t.stock_id && x.t < t.t && t.t - x.t <= 10 * 6e4 && t.price > x.price,
        );
        if (b)
          add(
            t.t,
            'low',
            'Quick flip',
            `Bought ${esc(s.ticker)} at ${money(b.price)} and sold ${Math.round((t.t - b.t) / 6e4)} min later at ${money(t.price)}`,
            t,
            {
              trades: [b, t],
              events: S.events.filter(
                (e) => e.player_id === t.stock_id && e.t >= b.t && e.t <= t.t && e.event !== 'tick',
              ),
            },
            { events: [], trades: [b.id, t.id] },
          );
      }
      if (nw > 0 && t.total >= 0.4 * nw)
        add(
          t.t,
          'low',
          'Very large trade',
          `${t.side} of ${money(t.total)} (${Math.round((t.total / nw) * 100)}% of current net worth)`,
          t,
        );
    });
    sus.sort((a, b) => b.t - a.t);
    // holdings value replay
    const sh = {},
      pts = [];
    let ti = 0;
    const times = [
      ...new Set(trades.map((t) => t.t).concat(S.events.filter((e) => e.t >= (trades[0]?.t ?? now)).map((e) => e.t))),
    ]
      .sort((a, b) => a - b)
      .concat(now);
    for (const T of times) {
      while (ti < trades.length && trades[ti].t <= T) {
        const t = trades[ti++];
        sh[t.stock_id] = (sh[t.stock_id] || 0) + (t.side === 'buy' ? 1 : -1) * t.shares;
      }
      let v = 0;
      for (const k in sh)
        if (sh[k] > 0) v += sh[k] * (T === now ? S.byId[k]?.price || 0 : (priceAt(k, T) ?? S.byId[k]?.price ?? 0));
      pts.push({ t: T, v: Math.round(v * 100) / 100 });
    }
    // trade activity by day
    const days = {};
    trades.forEach((t) => {
      const d = new Date(t.t).toISOString().slice(0, 10);
      days[d] = days[d] || { b: 0, s: 0 };
      t.side === 'buy' ? (days[d].b += t.total) : (days[d].s += t.total);
    });
    return { trades, filings, sus, susT, pts, days, nw };
  }

  function evTable(list) {
    if (!list.length) return '';
    return `<h4>Grade filings / price events</h4><table class="pi-dt"><thead><tr><th>Exact time</th><th>Stock</th><th>Type</th><th>Subject</th><th>Kind</th><th>Assignment</th><th class="r">Before</th><th class="r">After</th><th class="r">Move</th><th>Counted</th></tr></thead><tbody>${[
      ...list,
    ]
      .sort((a, b) => a.t - b.t)
      .map((e) => {
        const s = S.byId[e.player_id];
        return `<tr><td>${new Date(e.t).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</td><td>${s ? tk(s) : '?'}</td><td>${esc(e.event)}</td><td>${esc(e.subject || '—')}</td><td>${esc(e.kind || '—')}</td><td>${esc(e.assignment || '—')}</td><td class="r">${money(e.old_price)}</td><td class="r">${money(e.new_price)}</td><td class="r ${cls(e.move_pct)}">${pct(e.move_pct)}</td><td>${e.counted === false ? 'No' : e.counted === true ? 'Yes' : '—'}</td></tr>`;
      })
      .join('')}</tbody></table>`;
  }
  function trTable(list) {
    if (!list.length) return '';
    return `<h4>Trades</h4><table class="pi-dt"><thead><tr><th>Exact time</th><th>Trader</th><th>Side</th><th>Stock</th><th class="r">Shares</th><th class="r">Price</th><th class="r">Total</th><th class="r">Fee</th><th class="r">Stock price now</th></tr></thead><tbody>${[
      ...list,
    ]
      .sort((a, b) => tms(a.created_at) - tms(b.created_at))
      .map((t) => {
        const s = S.byId[t.stock_id],
          o = S.byId[t.player_id];
        return `<tr><td>${new Date(tms(t.created_at)).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</td><td>${o ? tk(o) : '?'}</td><td>${t.side === 'buy' ? 'Buy' : 'Sell'}</td><td>${s ? tk(s) : '?'}</td><td class="r">${t.shares}</td><td class="r">${money(t.price)}</td><td class="r">${money(t.total)}</td><td class="r">${t.fee ? money(t.fee) : '—'}</td><td class="r">${s ? money(s.price) : '—'}</td></tr>`;
      })
      .join('')}</tbody></table>`;
  }
  function flagEv(f, pid) {
    const d = f.details || {},
      ids = (a) => (Array.isArray(a) ? a : a != null ? [a] : []).map(String),
      ev = [],
      tr = [];
    const eid = ids(d.events).concat(ids(d.event_id)),
      tid = ids(d.trades).concat(ids(d.trade_id)),
      gid = ids(d.low_entry).concat(ids(d.high_entry), ids(d.grade_entry_id), ids(d.entries));
    S.events.forEach((e) => {
      if (eid.includes(String(e.id)) || (e.grade_entry_id != null && gid.includes(String(e.grade_entry_id))))
        ev.push(e);
    });
    S.trades.forEach((t) => {
      if (tid.includes(String(t.id))) tr.push(t);
    });
    if (!ev.length && !tr.length && d.subject)
      S.events
        .filter((e) => sameId(e.player_id, pid) && /^(filing|correction)$/.test(e.event) && e.subject === d.subject)
        .forEach((e) => ev.push(e));
    return { events: ev, trades: tr };
  }
  function kv(d) {
    const ent = Object.entries(d || {}).filter(([k, v]) => v == null || typeof v !== 'object');
    return ent.length
      ? `<div class="pi-kv">${ent.map(([k, v]) => `<span><b>${esc(k.replace(/_/g, ' '))}</b> ${esc(String(v))}</span>`).join('')}</div>`
      : '';
  }
  function drop(ev, extra = '') {
    const body = extra + evTable(ev.events || []) + trTable(ev.trades || []);
    return (
      body ||
      '<p class="empty">No matching records are loaded for this item. They may be older than the data the admin view loads.</p>'
    );
  }
  async function openPI(pid) {
    const p = S.byId[pid];
    if (!p) return;
    const cur = document.querySelector('.pi-sheet');
    if (cur && cur.dataset.pid === String(pid)) {
      cur.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.querySelector('.pi-sheet')?.remove();
    const sh = document.createElement('div');
    sh.className = 'pi-sheet';
    sh.dataset.pid = String(pid);
    sh.innerHTML = '<div class="pi"><p class="empty">Loading player report…</p></div>';
    document.body.appendChild(sh);
    sh.addEventListener('click', (ev) => {
      if (ev.target === sh) sh.remove();
    });
    let flags = [],
      flagErr = '';
    try {
      const { data, error } = await sb.rpc('league_flags', { p_league: lid(), p_status: 'all' });
      if (error) throw error;
      flags = (data || []).filter((f) => sameId(f.player?.id, pid));
    } catch (e) {
      flagErr = msgOf(e);
    }
    if (!sh.isConnected) return;
    const A = analyze(p),
      rk = hostRanked(),
      rank = rk.findIndex((x) => x.p.id === pid) + 1,
      st = S.standings[pid] || {},
      c7 = change7(p),
      start = startNW(S.league),
      ret = (A.nw / start - 1) * 100;
    const hold = S.holdings
      .filter((h) => h.owner_id === pid && h.shares > 0 && S.byId[h.stock_id])
      .map((h) => {
        const s = S.byId[h.stock_id];
        return { s, h, val: h.shares * s.price, pl: h.shares * s.price - h.cost };
      })
      .sort((a, b) => b.val - a.val);
    const holders = S.holdings
      .filter((h) => h.stock_id === pid && h.shares > 0 && S.byId[h.owner_id])
      .map((h) => ({ o: S.byId[h.owner_id], h }))
      .sort((a, b) => b.h.shares - a.h.shares);
    const bears = (isHost() ? H.data.bear_positions || [] : []).filter(
      (b) => sameId(b.owner_id, pid) || sameId(b.stock_id, pid),
    );
    const can = on() && (isHost() || !sameId(p.user_id, S.uid));
    const keyOf = (rule, c) =>
      [
        'manual',
        pid,
        rule,
        [...c.events]
          .map(Number)
          .sort((a, b) => a - b)
          .join(','),
        [...c.trades]
          .map(Number)
          .sort((a, b) => a - b)
          .join(','),
      ].join(':');
    const manualKeys = new Set(
      flags
        .filter((f) => f.rule === 'manual')
        .map((f) =>
          [
            'manual',
            pid,
            f.details?.pattern || '',
            (f.details?.events || [])
              .map(Number)
              .sort((a, b) => a - b)
              .join(','),
            (f.details?.trades || [])
              .map(Number)
              .sort((a, b) => a - b)
              .join(','),
          ].join(':'),
        ),
    );
    const live = flags.filter((f) => f.status !== 'dismissed'),
      openF = live.filter((f) => f.status === 'open' || (f.appeals || []).some((a) => a.status === 'open')),
      doneF = live.filter((f) => !openF.includes(f));
    const cleared = flags.filter((f) => f.status === 'dismissed');
    const susRows = A.sus
      .filter((x) => !manualKeys.has(keyOf(x.rule, x.cheat)))
      .map((x) => ({ ...x, kind: 'pat' }))
      .concat(
        cleared.map((f) => ({
          kind: 'flag',
          f,
          t: tms(f.reviewed_at || f.created_at),
          sev: 'high',
          rule: f.rule === 'manual' ? f.details?.pattern || 'Marked cheat' : f.rule,
          detail: esc(f.summary || '') + ' <span class="tag">cleared</span>',
          ev: flagEv(f, pid),
        })),
      )
      .sort((a, b) => b.t - a.t);
    window.__piSus = susRows;
    const btnX = (i) =>
      can
        ? `<button type="button" class="pi-j pi-no" data-mark="${i}" title="Mark as cheating: moves this to 'Flagged by the cheat scan' and applies corrections (undoes the cheat's price effect, tops up anyone who would lose value).">✕</button>`
        : '';
    const btnOk = (f) =>
      can
        ? `<button type="button" class="pi-j pi-ok" data-clear="${f.id}" title="Clear: moves this back to 'Suspicious history' (kept at high level) and undoes its corrections without taking anyone's top-ups back.">✓</button>`
        : '';
    const flagRows = (fs) =>
      fs.length
        ? `<div class="tw"><table><thead><tr><th>When</th><th>Severity</th><th>Rule</th><th>What happened</th><th>Status</th></tr></thead><tbody>${fs.map((f) => `<tr class="flg pi-exp" tabindex="0"><td data-sort="${tms(f.created_at)}">${btnOk(f)}<span class="pi-car">▸</span>${dt(tms(f.created_at))}</td><td><span class="sev ${esc(f.severity || 'low')}">${esc(f.severity || '—')}</span></td><td>${esc(f.rule || '')}</td><td>${esc(f.summary || '')}${f.review_note ? `<div class="note">Review: ${esc(f.review_note)}</div>` : ''}${(f.appeals || []).map((a) => `<div class="note">Appeal (${esc(a.status)}): ${esc(a.message || '')}${a.response ? ` → ${esc(a.response)}` : ''}</div>`).join('')}</td><td>${esc(f.status || '')}</td></tr><tr class="pi-drow" hidden><td colspan="5"><div class="pi-drop">${kv(f.details)}${drop(flagEv(f, pid))}</div></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="empty">None.</p>';
    const ruleCount = {};
    flags.forEach((f) => (ruleCount[f.rule] = (ruleCount[f.rule] || 0) + 1));
    const dayKeys = Object.keys(A.days).sort().slice(-30);
    sh.querySelector('.pi').innerHTML = `<button class="pi-x">✕ Close</button>
   <div class="pi-top">${tk(p)}<h1>${esc(p.display_name)}</h1><span class="pi-ro">${isHost() ? 'Admin' : 'League staff'} · read-only report</span>${isHost() ? '<button class="pi-va" type="button">👁 View as this player</button>' : ''}</div>
   <p class="note">${esc(S.league?.name || '')} · joined ${p.created_at ? dt(tms(p.created_at)) : '—'}${p.fair === false ? ' · not in fair play' : ''}${p.hidden && p.hidden.length ? ' · hides some stats from players' : ''}</p>
   <nav class="pi-nav"><a href="#pi-ov">Overview</a><a href="#pi-fl">Flags${openF.length ? `<span class="n">${openF.length}</span>` : ''}</a><a href="#pi-su">Suspicious${A.sus.length ? `<span class="n">${A.sus.length}</span>` : ''}</a><a href="#pi-gr">Graphs</a><a href="#pi-ho">Holdings</a><a href="#pi-tr">Trades</a><a href="#pi-fi">Filings</a>${bears.length ? '<a href="#pi-be">Bear positions</a>' : ''}</nav>
   <div id="pi-ov" class="pi-kpis"><div><small>Rank</small><b>${rank ? `#${rank} of ${rk.length}` : '—'}</b></div><div><small>Net worth</small><b>${money(A.nw)}</b></div><div><small>Return since start</small><b class="${cls(ret)}">${pct(ret)}</b></div>
    <div><small>Cash</small><b>${money(st.cash ?? p.cash)}</b></div><div><small>Stock price</small><b>${money(p.price)}</b></div><div><small>Price, 7 days</small><b class="${cls(c7)}">${pct(c7)}</b></div>
    <div><small>Trades</small><b>${A.trades.length}</b></div><div><small>Grades filed</small><b>${A.filings.filter((e) => e.event === 'filing').length}</b></div><div><small>Flags (open / total)</small><b>${flagErr ? '—' : `${openF.length} / ${flags.length}`}</b></div></div>
   <h2 id="pi-fl">Flagged by the cheat scan</h2>${flagErr ? `<p class="empty">Couldn't load flags: ${esc(flagErr)}</p>` : `<h3 style="font-size:14px;margin:4px 0 6px">Open</h3>${flagRows(openF)}<h3 style="font-size:14px;margin:14px 0 6px">Confirmed as cheating</h3>${flagRows(doneF)}`}
   <h2 id="pi-su">Suspicious history <small>pattern checks run in your browser, not official flags</small></h2>
   ${susRows.length ? `<div class="tw"><table><thead><tr><th>When</th><th>Level</th><th>Pattern</th><th>Details</th></tr></thead><tbody>${susRows.map((x, i) => `<tr class="sus pi-exp" tabindex="0"><td data-sort="${x.t}">${btnX(i)}<span class="pi-car">▸</span>${dt(x.t)}</td><td><span class="sev ${x.sev}" data-sort="${{ low: 1, med: 2, high: 3 }[x.sev] || 0}">${x.sev === 'med' ? 'medium' : x.sev}</span></td><td>${esc(x.rule)}</td><td><span class="pi-lk">${x.detail}</span></td></tr><tr class="pi-drow" hidden><td colspan="4"><div class="pi-drop">${drop(x.ev)}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Nothing unusual found.</p>'}
   <h2 id="pi-gr">Graphs</h2><div class="pi-g">
    <div class="pi-card"><h3>Stock price</h3>${chartFig(
      seriesOf(pid)
        .map((e) => ({
          t: e.t,
          v: e.new_price,
          label: eventLabel(e),
          m: /^(filing|correction)$/.test(e.event) ? e.move_pct : undefined,
        }))
        .concat([{ t: Date.now(), v: p.price }]),
      200,
      'Price history',
      false,
    )}</div>
    <div class="pi-card"><h3>Value of stocks they own, over time</h3>${A.pts.length > 1 ? chartFig(A.pts, 200, 'Holdings value', false) : '<p class="empty">No trades yet.</p>'}<p class="note">Rebuilt from their trades and each stock's price at the time. Cash isn't included.</p></div>
    <div class="pi-card"><h3>Grade filings: price move per filing</h3>${bars(
      A.filings.slice(-40).map((e) => ({
        v: e.move_pct,
        l: `${dt(e.t)} ${e.subject || ''}${e.event === 'correction' ? ' (correction)' : ''}`,
        c: e.event === 'correction' ? '#ff9f0a' : null,
      })),
      { fmt: (v) => (v > 0 ? '+' : '') + pnum(v, 1) + '%', signed: true },
    )}<p class="note">Orange bars are corrections.</p></div>
    <div class="pi-card"><h3>Trading per day, last 30 active days</h3>${bars(
      dayKeys.flatMap((d) => [
        { v: A.days[d].b, l: d + ' bought', c: '#30d158' },
        { v: A.days[d].s, l: d + ' sold', c: '#8e8e93' },
      ]),
      { fmt: (v) => money(v) },
    )}<p class="note">Green = bought, grey = sold, in P$.</p></div>
    ${
      flags.length
        ? `<div class="pi-card"><h3>Flags by rule</h3>${bars(
            Object.entries(ruleCount).map(([k, v]) => ({ v, l: k, c: '#ff453a' })),
            { fmt: (v) => v + ' flags' },
          )}<p class="note">${Object.keys(ruleCount).map(esc).join(' · ')}</p></div>`
        : ''
    }
   </div>
   <h2 id="pi-ho">Holdings</h2><div class="pi-g"><div class="pi-card"><h3>Stocks they own</h3>${hold.length ? `<table><thead><tr><th>Stock</th><th class="r">Shares</th><th class="r">Value</th><th class="r">Profit</th></tr></thead><tbody>${hold.map((x) => `<tr><td>${tk(x.s)} ${esc(x.s.display_name)}</td><td class="r">${x.h.shares}</td><td class="r">${money(x.val)}</td><td class="r ${cls(x.pl)}">${x.pl >= 0 ? '+' : '−'}${money(Math.abs(x.pl))}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">None.</p>'}</div>
    <div class="pi-card"><h3>Who owns their stock</h3>${holders.length ? `<table><thead><tr><th>Player</th><th class="r">Shares</th><th class="r">Value</th></tr></thead><tbody>${holders.map((x) => `<tr><td>${tk(x.o)} ${esc(x.o.display_name)}</td><td class="r">${x.h.shares}</td><td class="r">${money(x.h.shares * p.price)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nobody yet.</p>'}</div></div>
   <h2 id="pi-tr">Trades <small>${A.trades.length} total · highlighted rows matched a pattern above</small></h2>
   ${
     A.trades.length
       ? `<div class="tw"><table><thead><tr><th>When</th><th>Side</th><th>Stock</th><th class="r">Shares</th><th class="r">Price</th><th class="r">Total</th><th class="r">Fee</th><th>Notes</th></tr></thead><tbody>${[
           ...A.trades,
         ]
           .reverse()
           .map((t) => {
             const s = S.byId[t.stock_id],
               n = A.susT.get(t.id) || [];
             return `<tr class="${n.length ? 'sus' : ''}"><td>${dt(t.t)}</td><td>${t.side === 'buy' ? 'Buy' : 'Sell'}</td><td>${s ? tk(s) : '?'}</td><td class="r">${t.shares}</td><td class="r">${money(t.price)}</td><td class="r">${money(t.total)}</td><td class="r">${t.fee ? money(t.fee) : '—'}</td><td>${n.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</td></tr>`;
           })
           .join('')}</tbody></table></div>`
       : '<p class="empty">No trades.</p>'
   }
   <h2 id="pi-fi">Grade filings & corrections</h2>
   ${
     A.filings.length
       ? `<div class="tw"><table><thead><tr><th>When</th><th>Type</th><th>Subject</th><th>Assignment</th><th class="r">Before</th><th class="r">After</th><th class="r">Move</th></tr></thead><tbody>${[
           ...A.filings,
         ]
           .reverse()
           .map(
             (e) =>
               `<tr class="${e.event === 'correction' || Math.abs(e.move_pct) >= 20 ? 'sus' : ''}"><td>${dt(e.t)}</td><td>${e.event === 'correction' ? 'Correction' : 'Filing'}${e.kind ? ` · ${esc(e.kind)}` : ''}</td><td>${esc(e.subject || '')}</td><td>${esc(e.assignment || '')}</td><td class="r">${money(e.old_price)}</td><td class="r">${money(e.new_price)}</td><td class="r ${cls(e.move_pct)}">${pct(e.move_pct)}</td></tr>`,
           )
           .join('')}</tbody></table></div>`
       : '<p class="empty">No filings.</p>'
   }
   ${
     bears.length
       ? `<h2 id="pi-be">Bear positions</h2><div class="tw"><table><thead><tr><th>Opened</th><th>Who</th><th>Against</th><th class="r">Stake</th><th class="r">Open price</th><th>Status</th></tr></thead><tbody>${bears
           .map((b) => {
             const o = S.byId[b.owner_id],
               s = S.byId[b.stock_id];
             return `<tr><td>${dt(tms(b.opened_at || b.created_at))}</td><td>${o ? tk(o) : '?'}</td><td>${s ? tk(s) : '?'}</td><td class="r">${money(b.stake)}</td><td class="r">${money(b.open_price)}</td><td>${esc(b.status || '')}</td></tr>`;
           })
           .join('')}</tbody></table></div>`
       : ''
   }`;
    sh.querySelector('.pi-x').onclick = () => sh.remove();
    sh.querySelectorAll('.tw .tk, .pi-card .tk, .pi-drop .tk').forEach((c) => {
      const t = (
          [...c.childNodes]
            .filter((n) => n.nodeType === 3)
            .map((n) => n.nodeValue)
            .join('') || c.textContent
        ).trim(),
        q = S.players.find((x) => x.ticker === t);
      if (q) {
        c.classList.add('pi-name', 'pi-tkl');
        c.dataset.pid = q.id;
        c.title = 'Open ' + q.display_name + "'s report";
        c.tabIndex = 0;
      }
    });
    wrap();
    sh.querySelectorAll('.tw tbody tr:not(.pi-exp):not(.pi-drow), .pi-card tbody tr').forEach((r) => {
      const l = r.querySelector('.pi-name');
      if (!l) return;
      r.classList.add('pi-row');
      r.title = 'Open ' + (S.byId[l.dataset.pid]?.display_name || 'player') + "'s report";
      r.addEventListener('click', (ev) => {
        if (ev.target.closest('.pi-name,a,button')) return;
        openPI(l.dataset.pid);
      });
    });
    if (sh.querySelector('.pi-va'))
      sh.querySelector('.pi-va').onclick = async () => {
        const b = sh.querySelector('.pi-va');
        b.disabled = true;
        b.textContent = 'Opening…';
        try {
          const m = store.get('ps-admin-as') || {};
          m[H.league] = String(pid);
          store.set('ps-admin-as', m);
          const sel = document.getElementById('abAs');
          if (sel) sel.value = String(pid);
          await hostApplyViewAs();
          sh.remove();
          hostRender();
          scrollTo({ top: 0, behavior: 'smooth' });
          toast(
            `Viewing as ${p.display_name}. This is exactly what they see. Pick "Spectator" in the top bar to go back.`,
          );
        } catch (e) {
          b.disabled = false;
          b.textContent = '👁 View as this player';
          toast(msgOf(e), true);
        }
      };
    const after = async (msg) => {
      toast(msg);
      try {
        if (isHost()) await hostRefresh();
        else {
          await loadAll();
          render();
        }
      } catch (e) {}
      sh.remove(); // openPI only scrolls an already-open sheet for the same player, so close it to rebuild with fresh data
      openPI(pid);
    };
    sh.querySelectorAll('[data-mark]').forEach(
      (b) =>
        (b.onclick = async (ev) => {
          ev.stopPropagation();
          const x = window.__piSus[+b.dataset.mark];
          if (!x) return;
          if (
            !confirm(
              `Mark this as cheating?\n\n${x.rule}\n\nIt moves to "Flagged by the cheat scan" and the corrections are applied right away: the cheat's price effect is undone, the cheater's flagged trades are reversed, and every other player who would lose value (stocks, index fund, leveraged funds, bear positions) is topped up in cash. You can undo it with the ✓.`,
            )
          )
            return;
          b.disabled = true;
          const tmp = document.createElement('div');
          tmp.innerHTML = x.detail || '';
          const args =
            x.kind === 'flag'
              ? { p_league: lid(), p_player: pid, p_pattern: x.rule, p_summary: x.rule, p_flag: x.f.id }
              : {
                  p_league: lid(),
                  p_player: pid,
                  p_pattern: x.rule,
                  p_summary: x.rule + ': ' + tmp.textContent,
                  p_events: x.cheat.events,
                  p_trades: x.cheat.trades,
                };
          const { error } = await sb.rpc('mark_cheat', args);
          if (error) {
            b.disabled = false;
            toast(msgOf(error), true);
            return;
          }
          after('Marked as cheating. Corrections applied.');
        }),
    );
    sh.querySelectorAll('[data-clear]').forEach(
      (b) =>
        (b.onclick = async (ev) => {
          ev.stopPropagation();
          if (
            !confirm(
              'Clear this flag?\n\nIt moves back to "Suspicious history" (kept at high level). Its corrections are undone, no top-ups are taken back from anyone, and anyone the undo would leave worse off is topped up in cash.',
            )
          )
            return;
          b.disabled = true;
          const { error } = await sb.rpc('clear_cheat', { p_flag: Number(b.dataset.clear) });
          if (error) {
            b.disabled = false;
            toast(msgOf(error), true);
            return;
          }
          after('Cleared. Moved back to Suspicious history.');
        }),
    );
    const tog = (r) => {
      const d = r.nextElementSibling;
      if (!d?.classList.contains('pi-drow')) return;
      d.hidden = !d.hidden;
      r.classList.toggle('open', !d.hidden);
    };
    sh.querySelectorAll('tr.pi-exp').forEach((r) => {
      r.onclick = (ev) => {
        if (ev.target.closest('.pi-name,a')) return;
        tog(r);
      };
      r.onkeydown = (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          tog(r);
        }
      };
    });
    const obs = [];
    for (const f of sh.querySelectorAll('.fig[data-pts]')) {
      try {
        drawChart(f, obs);
      } catch (e) {
        console.warn(e);
      }
    }
    new MutationObserver((m, o) => {
      if (!sh.isConnected) {
        obs.forEach((x) => x.disconnect?.());
        o.disconnect();
      }
    }).observe(document.body, { childList: true });
    sh.querySelectorAll('.pi-nav a').forEach(
      (a) =>
        (a.onclick = (ev) => {
          ev.preventDefault();
          sh.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }),
    );
  }
})();
