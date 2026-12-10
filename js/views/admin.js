/* ---------- ADMIN (front office) ---------- */
function adminMatches() {
  const q = (S.ui.adQ || '').trim().toLowerCase();
  return (S.admin?.accounts || []).filter((a) => !q || String(a.username || '').includes(q));
}
function adminRows() {
  const rows = adminMatches();
  if (!rows.length) return '<tr><td colspan="8" class="muted">No accounts match.</td></tr>';
  return rows
    .map(
      (
        a,
      ) => `<tr><td><b>${esc(a.username || '(no name)')}</b>${a.is_admin ? ' <span class="tag">Admin</span>' : ''}</td><td>${ago(a.created_at)}</td><td class="n">${a.leagues}</td><td class="n">${a.created}</td><td class="n">${a.filings}</td><td class="n">${a.trades}</td><td class="n">${money(a.top_cash)}</td>
    <td class="n">${a.is_admin ? '' : `<button class="btn small ghost" data-delacct="${esc(a.user_id)}">Delete</button>`}</td></tr>`,
    )
    .join('');
}
function viewAdmin() {
  if (!S.isAdmin)
    return `<div class="head"><h1>Staff only</h1><p>The front office is for the site admin. <a href="#market">Back to the market</a>.</p></div>`;
  const A = S.admin;
  if (!A) return `<div class="head"><h1>Front office</h1><p class="muted">Opening the books…</p></div>`;
  const st = A.settings,
    m = adminMatches().filter((a) => !a.is_admin),
    q = (S.ui.adQ || '').trim();
  return `<div class="head"><h1>Front office</h1><p>Site-wide controls for spam and abuse. Everything here is for the whole site, not one league.</p><p><a class="btn small primary" href="#host">Market view: every league, read only</a></p></div>
  <div class="grid2">
   <div class="panel"><h2>Sign-ups</h2>
    <p><b>${A.signups_hour}</b> new account${A.signups_hour === 1 ? '' : 's'} in the last hour. The limits are ${st.signup_per_network_hour} per network and ${st.signup_global_hour} site-wide each hour.</p>
    <label class="toggle"><input type="checkbox" id="adLock" ${st.lockdown ? 'checked' : ''}> Lockdown: new accounts need a league's invite code</label>
    <p class="hint">Turn this on during a spam wave. Friends with a code can still sign up, and everyone already playing is unaffected.${st.lockdown ? ' <b>Lockdown is on.</b>' : ''}</p></div>
   <div class="panel"><h2>Spot the bots</h2><p class="hint" style="margin-top:0">Look for runs of near-identical usernames made minutes apart, giant cash piles, and lots of filings in a day.</p>
    <label for="adQ">Filter usernames</label><input type="search" id="adQ" value="${esc(q)}" placeholder="justin67_">
    ${q && m.length > 1 ? `<button class="btn sell" id="adBulk" style="margin-top:12px;width:100%">Delete all ${m.length} matching accounts</button>` : ''}</div>
  </div>
  <section class="block"><h2>Accounts</h2><p class="hint" style="margin-top:-4px">Newest first. Deleting an account removes the leagues it started and delists its stocks everywhere, paying shareholders out at the current price.</p>
   <div class="scroll"><table><thead><tr><th>Username</th><th>Joined</th><th class="n">Leagues</th><th class="n">Started</th><th class="n">Filings</th><th class="n">Trades</th><th class="n">Top cash</th><th></th></tr></thead><tbody id="adAcc">${adminRows()}</tbody></table></div></section>
  <section class="block"><h2>Leagues</h2><div class="scroll"><table><thead><tr><th>League</th><th>Commissioner</th><th class="n">Players</th><th>Type</th><th>Made</th><th></th></tr></thead><tbody>
   ${A.leagues.map((l) => `<tr><td><b>${esc(l.name)}</b> <span class="muted">${esc(l.code)}</span></td><td>${esc(l.owner || '(gone)')}</td><td class="n">${l.members}</td><td>${l.is_public ? 'Public' : 'Private'}${l.require_approval ? ', approval' : ''}</td><td>${ago(l.created_at)}</td><td class="n"><a class="btn small" href="#host/${esc(l.id)}">Join as admin</a> <button class="btn small ghost" data-delleague="${esc(l.id)}">Delete</button></td></tr>`).join('')}
   </tbody></table></div></section>`;
}
async function loadAdmin() {
  const { data, error } = await sb.rpc('admin_overview');
  if (error) {
    toast(msgOf(error), true);
    return;
  }
  S.admin = data;
}
async function bindAdmin() {
  if (!S.isAdmin) return;
  if (!S.admin) {
    await loadAdmin();
    if (route() === 'admin' && S.admin) renderView();
    return;
  }
  $('#adQ').addEventListener('input', (e) => {
    S.ui.adQ = e.target.value;
    $('#adAcc').innerHTML = adminRows();
    bindAdminRows();
    const q = e.target.value.trim(),
      m = adminMatches().filter((a) => !a.is_admin),
      b = $('#adBulk');
    if ((q && m.length > 1) !== !!b) {
      const pos = e.target.selectionStart;
      renderView();
      const i = $('#adQ');
      i.focus();
      i.setSelectionRange(pos, pos);
    } else if (b) b.textContent = `Delete all ${m.length} matching accounts`;
  });
  $('#adLock').onchange = async (e) => {
    const on = e.target.checked;
    const { error } = await sb.rpc('admin_set_lockdown', { p_on: on });
    if (error) {
      e.target.checked = !on;
      return toast(msgOf(error), true);
    }
    toast(on ? 'Lockdown on. New sign-ups need an invite code.' : 'Lockdown off. Sign-ups are open.', false, {
      title: on ? 'Doors locked' : 'Doors open',
      scrawl: on ? 'nobody in.' : 'welcome back.',
    });
    await loadAdmin();
    renderView();
  };
  $('#adBulk')?.addEventListener('click', () => {
    const m = adminMatches().filter((a) => !a.is_admin);
    dialog({
      title: `Delete ${m.length} accounts?`,
      ok: `Delete ${m.length} accounts`,
      okClass: 'sell',
      body: `<p>${m
        .slice(0, 8)
        .map((a) => `<b>${esc(a.username)}</b>`)
        .join(
          ', ',
        )}${m.length > 8 ? ` and ${m.length - 8} more` : ''}.</p><p>Each one's leagues are deleted and its stocks are delisted everywhere, with shareholders paid out. This can't be undone.</p>`,
      onOk: async () => {
        let n = 0;
        // deleted accounts leave the list as they go, so pressing the button again after an error resumes
        while (m.length) {
          const { error } = await sb.rpc('admin_delete_account', { p_user: m[0].user_id });
          if (error) throw new Error(`Stopped after ${n}, ${m.length} left: ${msgOf(error)}`);
          m.shift();
          n++;
        }
        toast(`Deleted ${n} accounts`, false, { title: 'Cleared out', scrawl: 'good riddance.' });
        S.ui.adQ = '';
        await loadAll();
        await loadAdmin();
        render();
      },
    });
  });
  for (const b of document.querySelectorAll('[data-delleague]'))
    b.onclick = () => {
      const l = S.admin.leagues.find((x) => x.id === b.dataset.delleague);
      dialog({
        title: `Delete ${l.name}?`,
        ok: 'Delete league',
        okClass: 'sell',
        body: `<p>All ${l.members} players lose their stocks, cash and history in this league. Their grades and other leagues aren't affected. This can't be undone.</p>`,
        onOk: async () => {
          const { error } = await sb.rpc('admin_delete_league', { p_league: l.id });
          if (error) throw error;
          toast(`${l.name} deleted`);
          await loadAll();
          await loadAdmin();
          render();
        },
      });
    };
  bindAdminRows();
}
function bindAdminRows() {
  for (const b of document.querySelectorAll('[data-delacct]'))
    b.onclick = () => {
      const a = S.admin.accounts.find((x) => x.user_id === b.dataset.delacct);
      dialog({
        title: `Delete ${a.username}?`,
        ok: 'Delete account',
        okClass: 'sell',
        body: `<p>The account, the ${a.created} league${a.created === 1 ? '' : 's'} it started, and its stock in ${a.leagues} league${a.leagues === 1 ? '' : 's'} are removed. Shareholders are paid out at the current price. This can't be undone.</p>`,
        onOk: async () => {
          const { error } = await sb.rpc('admin_delete_account', { p_user: a.user_id });
          if (error) throw error;
          toast(`${a.username} deleted`);
          await loadAll();
          await loadAdmin();
          render();
        },
      });
    };
}

/* ---------- ADMIN LEAGUE CONSOLE (join as admin: no player slot, nothing announced) ---------- */
function viewAdminLeague(id) {
  if (!S.isAdmin)
    return `<div class="head"><h1>Staff only</h1><p>This is for the site admin. <a href="#leagues">Back to leagues</a>.</p></div>`;
  const D = S.ui.admL;
  if (!D || D.league.id !== id)
    return `<div class="head"><h1>Admin console</h1><p class="muted">Opening the league…</p></div>`;
  const L = D.league,
    srt = S.ui.admSort || { k: 'net_worth', d: -1 };
  const sv = {
    ticker: (p) => p.ticker,
    username: (p) => (p.username || '').toLowerCase(),
    net_worth: (p) => Number(p.net_worth) || 0,
    cash: (p) => Number(p.cash) || 0,
    price: (p) => Number(p.price) || 0,
  };
  const P = [...D.players].sort((a, b) => {
    const x = sv[srt.k](a),
      y = sv[srt.k](b);
    return (x < y ? -1 : x > y ? 1 : 0) * srt.d;
  });
  const txt = (k) => k === 'ticker' || k === 'username';
  const th = (k, l, n) =>
    `<th class="${n ? 'n' : ''}" aria-sort="${srt.k === k ? (srt.d < 0 ? 'descending' : 'ascending') : 'none'}"><button type="button" data-asort="${k}" style="all:unset;cursor:pointer;font:inherit">${l}${srt.k === k ? (txt(k) ? (srt.d > 0 ? ' A–Z' : ' Z–A') : srt.d < 0 ? ' ▼' : ' ▲') : ''}</button></th>`;
  const byId = Object.fromEntries(P.map((p) => [p.id, p])),
    byUser = Object.fromEntries(P.map((p) => [p.user_id, p]));
  const who = (id) => {
    const p = byId[id];
    return p
      ? `<b>${esc(p.ticker)}</b> <span class="muted">${esc(p.username || '')}</span>`
      : '<span class="muted">(gone)</span>';
  };
  return `<div class="head"><h1>${esc(L.name)} <span class="tag">Admin</span></h1><p>You're in this league as admin: you don't take a player slot, nobody is told, and you don't appear in standings. Edits apply immediately. <span class="muted">Code ${esc(L.code)} · ${P.length} / ${L.rule_max_players} players</span></p>
   <p><a class="btn small" href="#host/${esc(L.id)}">Back to the league</a> <a class="btn small" href="#admin">Front office</a> <button class="btn small ghost" id="admReload">Refresh</button></p></div>
  <section class="block"><h2>Players</h2><p class="hint" style="margin-top:-4px">Change cash or share price, then Save. A price change is logged on the stock's chart as "Price adjusted".</p>
   <div class="scroll"><table><thead><tr>${th('ticker', 'Stock')}${th('username', 'Account')}${th('net_worth', 'Net worth', 1)}${th('cash', 'Cash', 1)}${th('price', 'Price', 1)}<th></th></tr></thead><tbody>
   ${P.map(
     (
       p,
     ) => `<tr><td><b>${esc(p.ticker)}</b> ${esc(p.display_name)}${lockTag(p)}</td><td>${esc(p.username || '')}</td><td class="n">${money(p.net_worth)}</td>
     <td class="n"><input type="number" step="0.01" min="0" style="width:120px" data-acash="${esc(p.id)}" value="${Number(p.cash).toFixed(2)}"></td>
     <td class="n"><input type="number" step="0.01" min="5" style="width:100px" data-aprice="${esc(p.id)}" value="${Number(p.price).toFixed(2)}"></td>
     <td class="n"><button class="btn small primary" data-asave="${esc(p.id)}">Save</button></td></tr>`,
   ).join('')}</tbody></table></div></section>
  <section class="block"><h2>Trades</h2><p class="hint" style="margin-top:-4px">Reversing a trade puts the cash and shares back as if it never happened, and removes it from the record. Newest 200.</p>
   ${
     D.trades.length
       ? `<div class="scroll"><table><thead><tr><th>When</th><th>Trader</th><th>Side</th><th>Stock</th><th class="n">Shares</th><th class="n">Price</th><th class="n">Total</th><th></th></tr></thead><tbody>
   ${D.trades
     .map(
       (
         t,
       ) => `<tr><td>${ago(t.created_at)}</td><td>${who(t.player_id)}</td><td>${t.side === 'buy' ? 'Buy' : 'Sell'}</td><td>${who(t.stock_id)}</td><td class="n">${t.shares}</td><td class="n">${money(t.price)}</td><td class="n">${money(t.total)}</td>
     <td class="n"><button class="btn small sell" data-arev="${t.id}">Reverse</button></td></tr>`,
     )
     .join('')}</tbody></table></div>`
       : '<p class="muted">No trades yet.</p>'
   }</section>
  <section class="block"><h2>Filed grades</h2><p class="hint" style="margin-top:-4px">Voiding a grade deletes it and undoes its price move in every league that player is in. Use it for fake or bad imports. Newest 200 from this league's players.</p>
   ${
     D.filings.length
       ? `<div class="scroll"><table><thead><tr><th>When</th><th>Player</th><th>Subject</th><th>Title</th><th class="n">Score</th><th class="n">Move</th><th></th></tr></thead><tbody>
   ${D.filings
     .map((g) => {
       const p = byUser[g.user_id];
       return `<tr><td>${ago(g.created_at)}</td><td>${p ? `<b>${esc(p.ticker)}</b> <span class="muted">${esc(p.username || '')}</span>` : ''}</td><td>${esc(g.subject)}</td><td>${esc(g.title || '')}</td>
     <td class="n">${Number(g.score).toFixed(1)}%${g.got != null ? ` <span class="muted">(${Number(g.got)}/${Number(g.out_of)})</span>` : ''}</td><td class="n ${cls(g.move_pct)}">${pct(g.move_pct)}</td>
     <td class="n"><button class="btn small sell" data-avoid="${g.id}">Void</button></td></tr>`;
     })
     .join('')}</tbody></table></div>`
       : '<p class="muted">No filings yet.</p>'
   }</section>`;
}
async function loadAdminLeague(id) {
  const { data, error } = await sb.rpc('admin_league_view', { p_league: id });
  if (error) {
    toast(msgOf(error), true);
    return false;
  }
  S.ui.admL = data;
  return true;
}
async function bindAdminLeague(id) {
  if (!S.isAdmin) return;
  const rr = () => (H.on ? hostRender() : renderView());
  const again = async () => {
    if (!(await loadAdminLeague(id))) return;
    // nothing came back (e.g. the league was deleted): stop here, or render -> bind -> again() loops and freezes the tab
    if (!S.ui.admL?.league) return toast("That league wasn't found.", true);
    if (H.on) {
      try {
        await hostLoad(id);
      } catch (e) {}
      const hp = hostParts();
      if (hp.sub === 'tools' && sameId(hp.lid, id)) hostRender();
    } else if (route() === 'adm-' + id) renderView();
  };
  if (!S.ui.admL?.league || !sameId(S.ui.admL.league.id, id)) return again();
  const D = S.ui.admL;
  $('#admReload').onclick = again;
  for (const b of document.querySelectorAll('[data-asort]'))
    b.onclick = () => {
      const k = b.dataset.asort,
        c = S.ui.admSort || { k: 'net_worth', d: -1 };
      S.ui.admSort = c.k === k ? { k, d: -c.d } : { k, d: k === 'ticker' || k === 'username' ? 1 : -1 };
      rr();
    };
  for (const b of document.querySelectorAll('[data-asave]'))
    b.onclick = async () => {
      const pid = b.dataset.asave,
        p = D.players.find((x) => x.id === pid);
      const cash = Number(document.querySelector(`[data-acash="${pid}"]`).value),
        price = Number(document.querySelector(`[data-aprice="${pid}"]`).value);
      const { error } = await busy(b, 'Saving…', () =>
        sb.rpc('admin_set_player', { p_player: pid, p_cash: cash, p_price: price }),
      );
      if (error) return toast(msgOf(error), true);
      toast(`${p.ticker} updated`);
      await again();
    };
  for (const b of document.querySelectorAll('[data-arev]'))
    b.onclick = () => {
      const t = D.trades.find((x) => x.id == b.dataset.arev);
      dialog({
        title: 'Reverse this trade?',
        ok: 'Reverse trade',
        okClass: 'sell',
        body: `<p>${t.side === 'buy' ? 'Bought' : 'Sold'} ${t.shares} shares for ${money(t.total)}. The cash and shares go back and the trade is erased. This can't be undone.</p>`,
        onOk: async () => {
          const { error } = await sb.rpc('admin_reverse_trade', { p_trade: t.id });
          if (error) throw error;
          toast('Trade reversed');
          await again();
        },
      });
    };
  for (const b of document.querySelectorAll('[data-avoid]'))
    b.onclick = () => {
      const g = D.filings.find((x) => x.id == b.dataset.avoid);
      dialog({
        title: 'Void this grade?',
        ok: 'Void grade',
        okClass: 'sell',
        body: `<p>${esc(g.subject)}${g.title ? `: ${esc(g.title)}` : ''}, ${Number(g.score).toFixed(1)}%. It's deleted and its price move is undone everywhere. This can't be undone.</p>`,
        onOk: async () => {
          const { error } = await sb.rpc('admin_void_filing', { p_entry: g.id });
          if (error) throw error;
          toast('Grade voided');
          await again();
        },
      });
    };
}
