/* ---------- STUDY TIMER ---------- */
const study = {
  s: null, // {id, minutes, elapsed(ms), last}
  away: false,
  iv: null,
  finishing: false,
  key: 'ps-study',
  todayMin() {
    return S.sessions
      .filter((x) => x.status !== 'active' && x.finished_at && Date.now() - new Date(x.finished_at) < 864e5)
      .reduce((a, x) => a + (x.paid_minutes ?? (x.status === 'done' && x.reward > 0 ? x.minutes : 0)), 0);
  },
  streak() {
    let n = 0;
    for (const x of [...S.sessions]
      .filter((x) => x.status !== 'active')
      .sort((a, b) => new Date(b.finished_at) - new Date(a.finished_at))) {
      if (x.status === 'done') n++;
      else break;
    }
    return n;
  },
  pay(min) {
    const left = Math.max(0, STUDY_CAP - this.todayMin()),
      paid = Math.min(min, left),
      base = paid * STUDY_RATE,
      fin = r2((base * 0.5 * min) / 120),
      streak = this.streak() + 1,
      spct = Math.min(25, 5 * (streak - 1)),
      sb = r2((base * spct) / 100);
    return {
      left,
      paid,
      base,
      fin,
      finPct: Math.round((50 * min) / 120),
      streak,
      spct,
      sb,
      total: r2(base + fin + sb),
    };
  },
  restore() {
    const act = S.sessions.find((x) => x.status === 'active');
    if (!act) {
      this.stopLocal();
      return;
    }
    if (this.s && this.s.id === act.id) return;
    const saved = store.get(this.key);
    this.s = { id: act.id, minutes: act.minutes, elapsed: saved?.id === act.id ? saved.elapsed : 0, last: Date.now() };
    this.loop();
  },
  async start(min) {
    const { data, error } = await sb.rpc('start_study', { p_minutes: min });
    if (error) throw error;
    this.s = { id: data.id, minutes: data.minutes, elapsed: 0, last: Date.now() };
    this.save();
    this.loop();
    await loadPersonal();
  },
  async cancel() {
    if (!this.s) return null;
    const id = this.s.id,
      sec = Math.floor(this.s.elapsed / 1000);
    const { data, error } = await sb.rpc('cancel_study', { p_session: id, p_elapsed_sec: sec });
    // keep the local timer (and its saved progress) unless the server really ended the session
    if (error) throw error;
    this.stopLocal();
    await loadAll();
    render();
    return data;
  },
  stopLocal() {
    this.halt();
    store.del(this.key);
  },
  halt() {
    clearInterval(this.iv);
    this.iv = null;
    this.s = null;
    this.renderBadge();
  },
  save() {
    if (this.s) store.set(this.key, { id: this.s.id, elapsed: this.s.elapsed });
  },
  paused() {
    return document.hidden || this.away;
  },
  remaining() {
    return this.s ? Math.max(0, this.s.minutes * 60000 - this.s.elapsed) : 0;
  },
  loop() {
    clearInterval(this.iv);
    this.iv = setInterval(() => this.tick(), 250);
    this.tick();
  },
  tick() {
    if (!this.s) return;
    const now = Date.now();
    if (!this.paused()) this.s.elapsed += Math.min(now - this.s.last, 2000);
    this.s.last = now;
    this.save();
    this.paint();
    if (this.remaining() <= 0) this.finish();
  },
  async finish() {
    if (this.finishing || !this.s) return;
    this.finishing = true;
    const { data, error } = await sb.rpc('finish_study', { p_session: this.s.id });
    this.finishing = false;
    if (error) {
      if (/isn't finished/.test(error.message)) {
        this.s.elapsed -= 15000;
        return;
      }
      toast(msgOf(error), true);
      this.stopLocal();
      await loadAll();
      render();
      return;
    }
    this.stopLocal();
    const where = data.leagues === 1 ? '' : ` in each of your ${data.leagues} leagues`;
    toast(
      data.reward > 0
        ? `+${money(data.reward)}${where}: ${money(data.base)} for ${data.paid_minutes} min, +${money(data.finish_bonus)} finish bonus${Number(data.streak_bonus) > 0 ? `, +${money(data.streak_bonus)} for ${data.streak} in a row` : ''}.${data.capped ? ` Only ${data.paid_minutes} min fit in today's ${STUDY_CAP}-minute limit.` : ''}`
        : `Session done! You've hit today's ${STUDY_CAP}-minute bonus limit, but it still counts for your streak (${data.streak} in a row).`,
      false,
      { title: 'Closing bell', scrawl: data.streak >= 3 ? `${data.streak} in a row!` : 'hit the books!' },
    );
    await loadAll();
    render();
  },
  fmt(ms) {
    const s = Math.ceil(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  },
  paint() {
    this.renderBadge();
    const t = $('#stTime');
    if (!t || !this.s) return;
    t.textContent = this.fmt(this.remaining());
    const f = Math.min(1, this.s.elapsed / (this.s.minutes * 60000));
    const fill = $('#stFill');
    if (fill) fill.style.width = f * 100 + '%';
    $('#stPaused').hidden = !this.paused();
  },
  renderBadge() {
    if (this.s || $('#live .study')) renderLive(!$('#live .study') || !this.s);
  },
};
document.addEventListener('visibilitychange', () => {
  if (study.s) study.s.last = Date.now();
  study.save();
  study.paint();
});
window.addEventListener('blur', () => {
  study.away = true;
  study.paint();
});
window.addEventListener('focus', () => {
  study.away = false;
  if (study.s) study.s.last = Date.now();
  study.paint();
});
window.addEventListener('pagehide', () => study.save());

function studyPayHTML(min) {
  const v = study.pay(min),
    n = S.mine.length;
  return `<ul class="list mv" style="margin-top:6px">
    <li>Base pay<span class="muted">${v.paid} min × ${money(STUDY_RATE)}</span><b class="pill" style="margin-left:auto">${money(v.base)}</b></li>
    <li>Finish bonus<span class="muted">+${v.finPct}% for a ${min}-min session</span><b class="pill up" style="margin-left:auto">+${money(v.fin)}</b></li>
    <li>Streak bonus<span class="muted">${v.spct ? `${v.streak} in a row, +${v.spct}%` : v.streak === 1 ? 'starts with your next finish' : ''}</span><b class="pill up" style="margin-left:auto">+${money(v.sb)}</b></li>
    <li><b>Total if you finish</b><b class="pill" style="margin-left:auto;font-size:19px">${money(v.total)}</b></li></ul>
   <p class="hint">${n > 1 ? `Paid in each of your ${n} leagues. ` : ''}${v.paid < min ? `Only ${v.paid} of these minutes fit in today's ${STUDY_CAP} bonus minutes. ` : ''}Give up early and you still get ${money(STUDY_RATE / 2)} a minute for the time you studied, but your streak resets.</p>`;
}
function viewStudy() {
  const today = study.todayMin(),
    left = Math.max(0, STUDY_CAP - today),
    n = S.mine.length,
    on = !!study.s,
    streak = study.streak();
  const recent = S.sessions.filter((x) => x.status !== 'active').slice(0, 10),
    m = S.ui.studyMin;
  return `<div class="head"><h1>${on ? "Head down. The clock only runs while you're here." : 'Hit the books'}</h1>
    <p>${on ? 'Switching tabs or leaving this window pauses the timer.' : `Pick how long, from ${STUDY_MIN} to ${STUDY_MAX} minutes, and start the timer. It pauses whenever you switch tabs or leave this window. Finish to earn ${money(STUDY_RATE)} a minute${n > 1 ? ` in each of your ${n} leagues` : ''}, a finish bonus that grows with the session, and a streak bonus for finishing in a row.`}</p></div>
  <div class="grid2">
   <div class="panel">
    ${
      on
        ? `<div class="timer" id="stTime" aria-live="off">--:--</div>
      <div class="trail" aria-hidden="true"><i id="stFill"></i></div>
      <p class="muted" style="margin:0">${study.s.minutes}-minute session · earns ${money(study.pay(study.s.minutes).total)}${n > 1 ? ' per league' : ''} if you finish</p>
      <p class="paused" id="stPaused" hidden><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>Paused. Come back to this tab to keep going.</p>
      <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button class="btn ghost" id="stCancel">Give up session</button></div>`
        : `<label for="stMin">Session length</label>
      <div class="slen"><output id="stMinOut" for="stMin">${m}</output> min</div>
      <input type="range" id="stMin" class="slider" min="${STUDY_MIN}" max="${STUDY_MAX}" step="5" value="${m}" aria-valuetext="${m} minutes">
      <div class="sticks" aria-hidden="true"><span>15</span><span>50</span><span>85</span><span>120</span></div>
      <div id="stPay">${studyPayHTML(m)}</div>
      <p class="err" id="stErr" role="alert"></p>
      <button class="btn primary" id="stGo" style="width:100%">Start ${m}-minute session</button>`
    }
   </div>
   <div><div class="stat"><div>Studied today<b>${today} min</b></div><div>Bonus minutes left<b>${left}</b></div><div>Study streak<b>${streak} in a row</b></div></div>
    <p class="hint">${streak ? `Finish your next session for a +${Math.min(25, 5 * streak)}% streak bonus.` : 'Finish two sessions in a row to start a streak bonus: +5% each, up to +25%.'} Your league sees when you finish a session, so a study streak shows up on the trading floor.</p></div>
  </div>
  <section class="block"><h2>Recent sessions</h2>${recent.length ? `<ul class="list">${recent.map((x) => `<li><span class="grow">${x.minutes}-minute session${x.status === 'done' && x.breakdown?.streak > 1 ? ` <span class="muted">· ${x.breakdown.streak} in a row</span>` : ''}</span>${x.status === 'done' ? (x.reward > 0 ? `<span class="pill up">+${money(x.reward)}</span>` : '<span class="tag">over daily limit</span>') : x.reward > 0 ? `<span class="tag">gave up after ${x.breakdown?.minutes_studied ?? '?'} min</span><span class="pill up">+${money(x.reward)}</span>` : '<span class="tag">gave up</span>'}<span class="when">${ago(x.finished_at || x.started_at)}</span></li>`).join('')}</ul>` : '<p class="muted">No sessions yet. Twenty-five focused minutes is a great start.</p>'}</section>`;
}
function bindStudy() {
  const r = $('#stMin');
  if (r)
    r.addEventListener('input', () => {
      const m = Number(r.value);
      S.ui.studyMin = m;
      $('#stMinOut').textContent = m;
      r.setAttribute('aria-valuetext', m + ' minutes');
      $('#stPay').innerHTML = studyPayHTML(m);
      $('#stGo').textContent = `Start ${m}-minute session`;
    });
  const go = $('#stGo');
  if (go)
    go.onclick = async () => {
      try {
        await busy(go, 'Starting…', () => study.start(S.ui.studyMin));
        renderView();
      } catch (e) {
        $('#stErr').textContent = msgOf(e);
      }
    };
  const c = $('#stCancel');
  if (c)
    c.onclick = () => {
      const min = Math.floor((study.s?.elapsed || 0) / 60000),
        pay = (min * STUDY_RATE) / 2,
        n = S.mine.length;
      dialog({
        title: 'Give up this session?',
        ok: 'Give up',
        okClass: 'sell',
        cancel: 'Keep studying',
        body: `<p>${min ? `You've studied ${min} minute${min === 1 ? '' : 's'}, so you'll get half pay: <b>${money(pay)}</b>${n > 1 ? ' in each league' : ''} instead of the full ${money(study.pay(study.s.minutes).total)}.` : "You haven't studied a full minute yet, so there's nothing to pay out."} Your study streak resets to 0.</p>`,
        onOk: async () => {
          const d = await study.cancel();
          if (d)
            toast(
              d.reward > 0
                ? `+${money(d.reward)} for ${d.minutes_studied} min${n > 1 ? ' in each league' : ''}. Streak reset.`
                : 'Session ended. Streak reset.',
              false,
              { title: 'Early close', scrawl: 'next time.' },
            );
        },
      });
    };
  study.paint();
}
