/* Учись — интерфейс. Данные хранятся только на этом устройстве (localStorage). */
(function () {
  'use strict';
  const C = window.UchisCore;
  const KEY = 'uchis.v1';
  const $app = document.getElementById('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const minW = (n) => { n = Math.abs(n); const a = n % 10, b = n % 100; return (a === 1 && b !== 11) ? 'минута' : (a >= 2 && a <= 4 && (b < 10 || b >= 20)) ? 'минуты' : 'минут'; };
  const M = (n) => `${n} ${minW(n)}`;
  const hash = (s) => { let h = 5381; s = 'uchis:' + s; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const fmtTime = (ts) => { const d = new Date(ts); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };

  // ---------- состояние ----------
  let S = load();
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw); s.settings = Object.assign({}, C.DEFAULT_SETTINGS, s.settings); C.SKILL_IDS.forEach((id) => { if (!s.progress[id]) s.progress[id] = C.newProgress(s.settings.grade)[id]; }); return s; } } catch (e) { console.error(e); }
    return null;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
  function fresh(pin, grade) {
    const settings = Object.assign({}, C.DEFAULT_SETTINGS, { grade });
    return { v: 1, createdAt: Date.now(), pinHash: hash(pin), settings, wallet: C.newWallet(), progress: C.newProgress(grade), sessions: [], quizzes: [], events: [] };
  }
  function tick() {
    if (!S) return;
    const ev = C.rollover(S.wallet, S.settings, new Date());
    ev.forEach((e) => { S.events.push(Object.assign({ ts: Date.now() }, e)); });
    if (S.events.length > 300) S.events = S.events.slice(-300);
    if (ev.length) save();
  }

  // ---------- навигация ----------
  let view = 'home', params = {}, timerId = null;
  function go(v, p) { view = v; params = p || {}; clearInterval(timerId); timerId = null; render(); window.scrollTo(0, 0); }
  function render() {
    if (!S) return renderSetup();
    tick();
    ({ home: renderHome, session: renderSession, spend: renderSpend, borrow: renderBorrow, credit: renderCreditInfo, gate: renderGate, parent: renderParent, summary: renderSummary }[view] || renderHome)();
  }
  $app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a; const h = actions[a]; if (h) h(b.dataset, b);
  });
  const actions = {};

  // ---------- первый запуск ----------
  let setupPin = '', setupPin2 = null, setupGrade = 5;
  function renderSetup() {
    $app.innerHTML = `
      <h1>Учись</h1>
      <div class="card"><b>Для родителя.</b> Ребёнок решает задания и зарабатывает минуты для игр и видео. Можно брать минуты в кредит, долг растёт на 20% за ночь. Вечером вы сверяете минуты с «Экранным временем» iPad.
      <p class="muted small">Все данные хранятся только на этом устройстве.</p></div>
      <div class="card">
        <div class="lbl">Класс</div>
        <div class="grid3" style="margin:8px 0 14px">${[4, 5, 6].map((g) => `<button class="btn ${g === setupGrade ? 'sel' : ''}" data-a="setGrade" data-g="${g}">${g} класс</button>`).join('')}</div>
        <div class="lbl">${setupPin2 === null ? 'Придумайте PIN родителя (4 цифры)' : 'Повторите PIN'}</div>
        <div class="pin">${'●'.repeat(setupPin.length)}${'○'.repeat(4 - setupPin.length)}</div>
        ${padHTML('setupKey', false)}
      </div>`;
  }
  actions.setGrade = (d) => { setupGrade = +d.g; renderSetup(); };
  actions.setupKey = (d) => {
    if (d.k === 'del') setupPin = setupPin.slice(0, -1); else if (/\d/.test(d.k) && setupPin.length < 4) setupPin += d.k;
    if (setupPin.length === 4) {
      if (setupPin2 === null) { setupPin2 = setupPin; setupPin = ''; }
      else if (setupPin2 === setupPin) { S = fresh(setupPin, setupGrade); save(); go('home'); return; }
      else { setupPin2 = null; setupPin = ''; alertBox('PIN не совпал, попробуйте ещё раз.'); }
    }
    renderSetup();
  };
  function alertBox(t) { const d = document.createElement('div'); d.className = 'banner bad'; d.textContent = t; $app.prepend(d); setTimeout(() => d.remove(), 3000); }

  // ---------- главный экран ребёнка ----------
  function renderHome() {
    const w = S.wallet, s = S.settings; const act = C.activeSpend(w);
    const cb = C.canBorrow(w, s), sa = C.spendAllowed(w, s);
    const left = Math.max(0, s.maxEarnPerDay - w.today.earned);
    let banners = '';
    if (w.breakToday) banners += `<div class="banner bad"><b>Сегодня вечер без гаджетов.</b> Второй день с долгом за неделю — так договорились.</div>`;
    if (w.penaltyDay && w.debt > 0 && s.ruleRepayFirst) banners += `<div class="banner bad"><b>Вчера день закончился с долгом.</b> Сначала погаси долг заданиями, потом можно тратить минуты.</div>`;
    if (w.debt > 0 && !w.penaltyDay) banners += `<div class="banner">Долг ${M(w.debt)}. Погаси до конца дня, иначе ночью он вырастет на ${Math.round(s.interestRate * 100)}% — до ${M(w.debt + Math.ceil(w.debt * s.interestRate))}.</div>`;
    $app.innerHTML = `
      <div class="top"><h1>Учись</h1><button class="btn ghost" data-a="toGate" aria-label="Родитель">🔒</button></div>
      ${banners}
      ${act ? `<div class="card"><div class="lbl">Идёт время для игр</div><div class="stat" id="actLeft"></div><div class="row" style="margin-top:10px"><button class="btn" data-a="toSpendView">Открыть таймер</button></div></div>` : ''}
      <div class="grid2">
        <div class="card"><div class="lbl">Баланс</div><div class="stat">${w.balance}</div><div class="muted small">${minW(w.balance)}</div></div>
        <div class="card"><div class="lbl">Долг</div><div class="stat ${w.debt ? 'debt' : ''}">${w.debt}</div><div class="muted small">рейтинг: ${C.RATING_NAMES[w.rating || 0]}</div></div>
      </div>
      <button class="btn primary big" data-a="startSession" ${left ? '' : 'disabled'}>Заработать минуты<br><span class="small">${s.tasksPerSession} задач — до ${M(s.minutesPerSession)}${left ? '' : ' · дневной лимит заработка исчерпан'}</span></button>
      <div class="grid2" style="margin-top:10px">
        <button class="btn big" data-a="toSpend" ${act || !sa.ok || !w.balance ? 'disabled' : ''}>Потратить</button>
        <button class="btn big" data-a="toBorrow" ${cb.ok ? '' : 'disabled'}>Взять в кредит</button>
      </div>
      ${!sa.ok ? `<p class="muted small">${esc(sa.why)}</p>` : ''}${!cb.ok ? `<p class="muted small">${esc(cb.why)}</p>` : ''}
      <div class="card small">
        <div class="row" style="justify-content:space-between"><span>Сегодня заработано</span><b>${M(w.today.earned)} из ${s.maxEarnPerDay}</b></div>
        <div class="row" style="justify-content:space-between"><span>Потрачено</span><b>${M(w.today.spent)}</b></div>
        <div class="row" style="justify-content:space-between"><span>Взято в кредит</span><b>${w.today.borrowed} из ${C.borrowCap(w, s)}</b></div>
        ${w.today.interest ? `<div class="row" style="justify-content:space-between"><span>Проценты за ночь</span><b class="flag">+${w.today.interest}</b></div>` : ''}
      </div>
      <button class="btn ghost" data-a="toCredit" style="width:100%">Как работает кредит?</button>`;
    if (act) { const upd = () => { const el = document.getElementById('actLeft'); if (!el) return; const ms = act.until - Date.now(); if (ms <= 0) { go('home'); return; } el.textContent = clock(ms); }; upd(); timerId = setInterval(upd, 1000); }
  }
  const clock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  actions.toGate = () => go('gate');
  actions.toCredit = () => go('credit');
  actions.toSpend = () => go('spend', { choose: true });
  actions.toSpendView = () => go('spend', {});
  actions.toBorrow = () => go('borrow');

  // ---------- кредит ----------
  function renderBorrow() {
    const w = S.wallet, s = S.settings; const cb = C.canBorrow(w, s);
    const opts = [5, 10, 15, 20, 30].filter((x) => x <= cb.max);
    const next = (x) => Math.ceil((w.debt + x) * s.interestRate);
    $app.innerHTML = `
      <div class="top"><h1>Кредит</h1><button class="btn ghost" data-a="home">Назад</button></div>
      <div class="card">Можно взять ещё <b>${M(cb.max || 0)}</b> сегодня. Сейчас долг ${M(w.debt)}.
      <p class="muted small">Заработанные минуты сначала гасят долг. Если к полуночи не вернёшь, долг вырастет на ${Math.round(s.interestRate * 100)}%. Если долг дойдёт до ${s.debtLimit} минут, кредит закроется.</p></div>
      <div class="choices">${opts.map((x) => `<button class="btn" data-a="doBorrow" data-m="${x}">${x} мин<br><span class="small muted">не вернёшь — завтра ${w.debt + x + next(x)}</span></button>`).join('') || `<p>${esc(cb.why || 'Кредит недоступен')}</p>`}</div>`;
  }
  actions.home = () => go('home');
  actions.doBorrow = (d) => { const r = C.borrow(S.wallet, S.settings, +d.m); save(); if (!r.ok) alertBox(r.why); go('home'); };

  function renderCreditInfo() {
    const s = S.settings, r = s.interestRate; let d = 30, rows = '';
    for (let i = 1; i <= 5; i++) { const add = Math.ceil(d * r); rows += `<tr><td>${i}-я ночь</td><td>${d}</td><td>+${add}</td><td><b>${d + add}</b></td></tr>`; d += add; }
    $app.innerHTML = `
      <div class="top"><h1>Как работает кредит</h1><button class="btn ghost" data-a="home">Назад</button></div>
      <div class="card">Кредит — это минуты, которые ты берёшь сейчас, а возвращаешь потом заданиями. Банк (это мы) берёт за это плату — <b>проценты</b>: каждую ночь непогашенный долг растёт на ${Math.round(r * 100)}%.</div>
      <div class="card"><b>Что будет, если взять 30 минут и не возвращать:</b>
      <table><tr><th></th><th>Долг</th><th>Проценты</th><th>Стало</th></tr>${rows}</table>
      <p class="small muted">Проценты начисляются на уже выросший долг — это называется <b>сложный процент</b>. Поэтому долги лучше гасить сразу.</p></div>
      <div class="card"><b>Кредитный рейтинг.</b> Каждый день, который закончился с долгом, снижает рейтинг, и банк даёт меньше: ${C.borrowCap({ rating: 0 }, s)} → ${C.borrowCap({ rating: 1 }, s)} → ${C.borrowCap({ rating: 2 }, s)} → 0 минут. Три дня без долга подряд повышают рейтинг на ступень, а неделя без долгов при отличном рейтинге даёт +5 минут к лимиту.</div>
      <div class="card small muted">Взрослые кредиты работают так же: чем лучше ты возвращаешь, тем больше тебе доверяют.</div>`;
  }

  // ---------- траты ----------
  function renderSpend() {
    const w = S.wallet, s = S.settings; const act = C.activeSpend(w);
    if (!act && params.choose) {
      const opts = [5, 10, 15, 20, 30, 45, 60].filter((x) => x <= w.balance);
      $app.innerHTML = `
        <div class="top"><h1>Потратить минуты</h1><button class="btn ghost" data-a="home">Назад</button></div>
        <div class="card">На балансе ${M(w.balance)}. Сколько включить? Таймер пойдёт сразу.<p class="small muted">Совет: поставь ещё таймер в «Часах» — когда ты в игре, это приложение не может напомнить.</p></div>
        <div class="choices">${opts.map((x) => `<button class="btn" data-a="doSpend" data-m="${x}">${x} мин</button>`).join('')}${w.balance > 0 && !opts.includes(w.balance) ? `<button class="btn" data-a="doSpend" data-m="${w.balance}">Все ${w.balance}</button>` : ''}</div>`;
      return;
    }
    if (!act) { go('home'); return; }
    $app.innerHTML = `
      <div class="top"><h1>Время для игр</h1><button class="btn ghost" data-a="home">На главную</button></div>
      <div class="timer" id="tLeft"></div>
      <div class="bar"><i id="tBar"></i></div>
      <p class="muted small" style="text-align:center">Можно закрыть приложение и играть. Когда вернёшься, увидишь остаток.</p>
      <button class="btn big" data-a="stopSpend">Закончить раньше (вернуть остаток)</button>`;
    const upd = () => { const ms = act.until - Date.now(); const el = document.getElementById('tLeft'); if (!el) return; if (ms <= 0) { el.textContent = 'Время вышло'; document.getElementById('tBar').style.width = '0%'; beep(); clearInterval(timerId); return; } el.textContent = clock(ms); document.getElementById('tBar').style.width = (100 * ms / (act.minutes * 60e3)) + '%'; };
    upd(); timerId = setInterval(upd, 500);
  }
  actions.doSpend = (d) => { const r = C.startSpend(S.wallet, S.settings, +d.m); save(); if (!r.ok) { alertBox(r.why); return; } go('spend', {}); };
  actions.stopSpend = () => { const back = C.stopSpend(S.wallet); save(); go('home'); if (back) alertBox(`Вернули на баланс ${M(back)}.`); };
  function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach((t) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.2, a.currentTime + t); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.2); }); } catch (e) {} if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }

  // ---------- сессия заданий ----------
  let Q = null; // состояние сессии
  actions.startSession = () => {
    const s = S.settings;
    Q = { n: s.tasksPerSession, idx: 0, credits: 0, marks: [], items: [], checksFailed: 0, leftApp: 0, lastSkill: null, started: Date.now(), phase: null };
    nextTask(); go('session');
  };
  function newItem(skillId, level) {
    const prog = S.progress[skillId]; const item = C.makeItem(skillId, level || C.levelFor(prog));
    return { item, limit: C.timeLimit(item, prog, S.settings.timeMode), t0: Date.now(), input: '', step: 0 };
  }
  function nextTask() {
    if (Q.idx >= Q.n) return finishSession();
    const skillId = C.chooseSkill(S.progress, S.settings.enabledSkills, Q.lastSkill); Q.lastSkill = skillId;
    Q.cur = newItem(skillId); Q.phase = 'main'; Q.fb = null;
  }
  function renderSession() {
    if (!Q) return go('home');
    const c = Q.cur, it = c.item; const sk = C.SKILLS[it.skill];
    const dots = Array.from({ length: Q.n }, (_, i) => `<span class="${Q.marks[i] || (i === Q.idx ? 'cur' : '')}"></span>`).join('');
    let body = '';
    if (Q.phase === 'feedback') {
      const f = Q.fb;
      body = `<div class="fb ${f.ok ? 'ok' : 'bad'}"><div class="sub"><b>${esc(f.title)}</b></div>${f.text ? `<div>${esc(f.text)}</div>` : ''}${f.explain ? `<p><b>Разбор:</b> ${esc(f.explain)}</p>` : ''}${f.rule ? `<p class="small muted">Правило: ${esc(f.rule)}</p>` : ''}</div>
        <button class="btn primary big" style="margin-top:12px" data-a="${f.next}">${esc(f.nextLabel)}</button>`;
    } else {
      let prompt = it.prompt, kind = it.kind, choices = it.choices, sub = '';
      if (Q.phase === 'check') { prompt = it.check.prompt; kind = 'choice'; choices = it.check.choices; sub = '<div class="muted small">Быстрый вопрос: как ты решал?</div>'; }
      else if (kind === 'steps') { const st = it.steps[c.step]; sub = `<div class="sub">Шаг ${c.step + 1} из ${it.steps.length}: <b>${esc(st.prompt)}</b></div>`; kind = 'int'; }
      const long = prompt.length > 60;
      body = `${sub && Q.phase === 'check' ? sub : ''}<div class="task ${long ? 'long' : ''}">${esc(prompt)}</div>${Q.phase !== 'check' ? sub : ''}
        ${c.limit ? `<div class="bar" id="qBar"><i style="width:100%"></i></div>` : ''}
        ${kind === 'choice' ? `<div class="choices">${choices.map((x) => `<button class="btn" data-a="choose" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`
          : `<div class="answer ${c.input ? '' : 'empty'}" id="ans">${c.input ? esc(c.input) : esc(it.hint || 'Введи ответ')}</div>${padHTML('key', kind === 'frac' || kind === 'dec')}`}`;
    }
    $app.innerHTML = `
      <div class="top"><div><div class="lbl">${esc(sk.title)} · уровень ${it.level}${Q.isTwin ? ' · похожая задача' : ''}</div></div><button class="btn ghost small" data-a="quitSession">Выйти</button></div>
      <div class="dots">${dots}</div>${body}`;
    if (Q.phase !== 'feedback' && c.limit) startTaskTimer();
  }
  function padHTML(act, withFrac) {
    const k = (v, l) => `<button class="btn" data-a="${act}" data-k="${v}">${l || v}</button>`;
    if (act === 'setupKey' || act === 'gateKey') return `<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((x) => k(x)).join('')}<span></span>${k('0')}${k('del', '⌫')}</div>`;
    return `<div class="pad">${k('7')}${k('8')}${k('9')}${k('del', '⌫')}${k('4')}${k('5')}${k('6')}${withFrac ? k(',') : '<span></span>'}${k('1')}${k('2')}${k('3')}${withFrac ? k('/') : '<span></span>'}${k('-', '−')}${k('0')}<span></span><button class="btn primary" data-a="submit">OK</button></div>`;
  }
  function startTaskTimer() {
    clearInterval(timerId); const c = Q.cur; const limit = Q.phase === 'check' ? Math.min(12, c.limit) : c.limit;
    const t0 = Q.phase === 'check' ? Q.checkT0 : c.t0;
    const upd = () => { const left = limit * 1000 - (Date.now() - t0); const bar = document.getElementById('qBar'); if (bar) { bar.firstElementChild.style.width = Math.max(0, 100 * left / (limit * 1000)) + '%'; bar.classList.toggle('hot', left < 5000); } if (left <= 0) { clearInterval(timerId); onAnswer(null, true); } };
    upd(); timerId = setInterval(upd, 250);
  }
  actions.key = (d) => {
    const c = Q.cur; if (d.k === 'del') c.input = c.input.slice(0, -1);
    else if (d.k === '-') c.input = c.input.startsWith('-') ? c.input.slice(1) : '-' + c.input;
    else if (c.input.length < 12) c.input += d.k;
    const el = document.getElementById('ans'); if (el) { el.textContent = c.input || (c.item.hint || 'Введи ответ'); el.classList.toggle('empty', !c.input); }
  };
  actions.submit = () => { if (Q.cur.input) onAnswer(Q.cur.input, false); };
  actions.choose = (d) => onAnswer(d.v, false);
  actions.quitSession = () => { if (Q && Q.idx > 0) finishSession(); else { Q = null; go('home'); } };

  function onAnswer(val, timeout) {
    clearInterval(timerId);
    const c = Q.cur, it = c.item, s = S.settings, prog = S.progress[it.skill]; const sk = C.SKILLS[it.skill];
    const sec = Math.round((Date.now() - c.t0) / 1000);
    if (Q.phase === 'check') {
      const ok = !timeout && String(val) === String(it.check.answer);
      if (ok) { award(1, 'ok'); C.updateProgress(prog, 'ok', Q.mainSec); feedback(true, 'Верно, и ты понимаешь, как решал!', '', '', '', 'nextQ', 'Дальше'); }
      else { Q.checksFailed++; award(0, 'bad'); C.updateProgress(prog, 'checkfail'); feedback(false, timeout ? 'Время на вопрос вышло' : 'Ответ на задачу был верный, но способ решения выбран неправильно', `Правильно: ${it.check.answer}. За эту задачу минуты не начисляются.`, it.explain, sk.rule, 'nextQ', 'Дальше'); }
      logItem(it, ok, Q.mainSec, false); return;
    }
    if (it.kind === 'steps' && !timeout) {
      const st = it.steps[c.step]; const ok = C.checkAnswer({ kind: 'int', answer: st.answer }, val);
      if (ok && c.step < it.steps.length - 1) { c.step++; c.input = ''; c.t0 = Date.now(); render(); return; }
      if (!ok) return wrong(`Шаг ${c.step + 1}: правильно ${st.answer}.`, false, sec);
      return right(sec);
    }
    if (timeout) return wrong(`Правильный ответ: ${C.fmt(it.answer.includes('/') ? it.answer : (isNaN(+it.answer) ? it.answer : +it.answer))}.`, true, sec);
    if (C.checkAnswer(it, val)) return right(sec);
    return wrong(`Правильный ответ: ${it.kind === 'frac' || isNaN(+it.answer) ? it.answer : C.fmt(+it.answer)}.`, false, sec);
  }
  function right(sec) {
    const c = Q.cur, it = c.item, s = S.settings, prog = S.progress[it.skill];
    if (Q.isTwin) { award(0.5, 'half'); C.updateProgress(prog, 'ok', sec); logItem(it, true, sec, true); return feedback(true, 'Верно! Тема понята.', 'За исправленную ошибку — половина минут.', '', '', 'nextQ', 'Дальше'); }
    if (it.check && it.level >= 2 && Math.random() < s.checkProbability) { Q.phase = 'check'; Q.checkT0 = Date.now(); Q.mainSec = sec; return render(); }
    award(1, 'ok'); C.updateProgress(prog, 'ok', sec); logItem(it, true, sec, false);
    feedback(true, pick(['Верно!', 'Отлично!', 'Точно!', 'Так держать!']), '', '', '', 'nextQ', 'Дальше');
  }
  function wrong(text, timeout, sec) {
    const c = Q.cur, it = c.item, prog = S.progress[it.skill], sk = C.SKILLS[it.skill];
    C.updateProgress(prog, timeout ? 'timeout' : 'wrong'); logItem(it, false, sec, Q.isTwin, timeout);
    if (Q.isTwin) { award(0, 'bad'); return feedback(false, 'Пока не получилось', text, it.explain, sk.rule, 'nextQ', 'Дальше'); }
    feedback(false, timeout ? 'Время вышло' : 'Не совсем', text, it.explain, sk.rule, 'twin', 'Похожая задача');
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function award(credit, mark) { Q.credits += credit; Q.marks[Q.idx] = mark; }
  function logItem(it, ok, sec, twin, timeout) { Q.items.push({ skill: it.skill, level: it.level, ok, sec, twin: !!twin, timeout: !!timeout }); }
  function feedback(ok, title, text, explain, rule, next, nextLabel) { Q.phase = 'feedback'; Q.fb = { ok, title, text, explain, rule, next, nextLabel }; save(); render(); }
  actions.twin = () => { const it = Q.cur.item; Q.isTwin = true; Q.cur = newItem(it.skill, it.level); Q.phase = 'main'; render(); };
  actions.nextQ = () => { Q.idx++; Q.isTwin = false; nextTask(); render(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && view === 'session' && Q && Q.phase !== 'feedback') Q.leftApp++; if (!document.hidden) render(); });

  function finishSession() {
    const s = S.settings; const answered = Q.marks.filter(Boolean).length; const n = Q.n;
    const minutes = C.sessionMinutes(s, Q.credits, n);
    const res = C.earn(S.wallet, s, minutes);
    const rec = { ts: Date.now(), n, answered, credits: Q.credits, minutes: res.credited, repaid: res.repaid, checksFailed: Q.checksFailed, leftApp: Q.leftApp, items: Q.items, quit: answered < n };
    rec.flags = C.analyzeSession(rec, S.sessions);
    S.sessions.push(rec); if (S.sessions.length > 400) S.sessions.shift();
    save(); Q = null; go('summary', { rec, capped: res.capped });
  }
  function renderSummary() {
    const r = params.rec;
    $app.innerHTML = `
      <h1>Готово!</h1>
      <div class="card"><div class="lbl">Заработано</div><div class="stat">+${r.minutes}</div><div class="muted">${minW(r.minutes)}</div>
      ${r.repaid ? `<p>Из них <b>${M(r.repaid)}</b> ушли на погашение долга. Осталось долга: ${M(S.wallet.debt)}.</p>` : ''}
      ${params.capped ? `<p class="muted small">${M(params.capped)} не начислены: дневной лимит заработка.</p>` : ''}
      ${r.quit ? '<p class="muted small">Сессия прервана: минуты только за решённые задачи.</p>' : ''}</div>
      <div class="card">Решено с первого раза: <b>${r.items.filter((x) => x.ok && !x.twin).length}</b> · исправлено после разбора: <b>${r.items.filter((x) => x.ok && x.twin).length}</b></div>
      <button class="btn primary big" data-a="home">На главную</button>`;
  }

  // ---------- вход родителя ----------
  let gatePin = '';
  function renderGate() {
    $app.innerHTML = `<div class="top"><h1>Родитель</h1><button class="btn ghost" data-a="home">Назад</button></div>
      <div class="card"><div class="lbl">PIN</div><div class="pin">${'●'.repeat(gatePin.length)}${'○'.repeat(4 - gatePin.length)}</div>${padHTML('gateKey')}</div>`;
  }
  actions.gateKey = (d) => {
    if (d.k === 'del') gatePin = gatePin.slice(0, -1); else if (gatePin.length < 4) gatePin += d.k;
    if (gatePin.length === 4) { const ok = hash(gatePin) === S.pinHash; gatePin = ''; if (ok) return go('parent', { tab: 'sum' }); S.events.push({ ts: Date.now(), type: 'pinFail' }); save(); renderGate(); alertBox('Неверный PIN'); return; }
    renderGate();
  };

  // ---------- режим родителя ----------
  const TABS = [['sum', 'Сводка'], ['rec', 'Сверка'], ['quiz', 'Зачёт'], ['skills', 'Навыки'], ['set', 'Настройки']];
  function renderParent() {
    const tab = params.tab || 'sum';
    $app.innerHTML = `<div class="top"><h1>Родитель</h1><button class="btn ghost" data-a="home">Выйти</button></div>
      <div class="tabs">${TABS.map(([k, l]) => `<button class="btn ${k === tab ? 'sel' : ''}" data-a="ptab" data-t="${k}">${l}</button>`).join('')}</div>
      <div id="pbody"></div>`;
    document.getElementById('pbody').innerHTML = ({ sum: pSummary, rec: pReconcile, quiz: pQuiz, skills: pSkills, set: pSettings }[tab])();
  }
  actions.ptab = (d) => go('parent', { tab: d.t });

  function pSummary() {
    const w = S.wallet, s = S.settings;
    const evNames = { clockBack: 'время на устройстве переводили назад', pinFail: 'неверный PIN родителя', ratingDown: 'рейтинг понижен', ratingUp: 'рейтинг повышен', bonus: 'бонус к лимиту', interest: 'начислены проценты' };
    const alerts = S.events.filter((e) => ['clockBack', 'pinFail'].includes(e.type)).slice(-5).reverse();
    const days = w.days.slice(-14).reverse();
    const sess = S.sessions.slice(-12).reverse();
    return `
      <div class="grid2"><div class="card"><div class="lbl">Баланс</div><div class="stat">${w.balance}</div></div><div class="card"><div class="lbl">Долг</div><div class="stat ${w.debt ? 'debt' : ''}">${w.debt}</div><div class="small muted">рейтинг: ${C.RATING_NAMES[w.rating || 0]}, лимит ${C.borrowCap(w, s)} мин</div></div></div>
      <div class="card small">Сегодня: заработано ${w.today.earned}, потрачено ${w.today.spent}, в кредит ${w.today.borrowed}, задекларировано игрового времени ${C.declaredMinutes(w, w.day)} мин.
      <br>Данные ведутся с ${new Date(S.createdAt).toLocaleDateString('ru-RU')} — если дата неожиданно свежая, приложение удаляли.</div>
      ${alerts.length ? `<div class="banner bad"><b>Сигналы:</b><br>${alerts.map((e) => `${fmtTime(e.ts)} — ${evNames[e.type]}`).join('<br>')}</div>` : ''}
      <h2>Последние сессии</h2>
      ${sess.length ? `<table><tr><th>Когда</th><th>Итог</th><th>Мин</th></tr>${sess.map((r) => `<tr><td>${fmtTime(r.ts)}</td><td>${r.items.filter((x) => x.ok && !x.twin).length}/${r.n} с 1-го раза${r.quit ? ' · прервана' : ''}${(r.flags || []).map((f) => `<div class="flag">⚑ ${esc(f)}</div>`).join('')}</td><td>+${r.minutes}</td></tr>`).join('')}</table>` : '<p class="muted">Пока нет.</p>'}
      <h2>По дням</h2>
      ${days.length ? `<table><tr><th>День</th><th>Зараб.</th><th>Потр.</th><th>Кредит</th><th>Долг на конец</th></tr>${days.map((d) => `<tr><td>${d.day.slice(5)}</td><td>${d.earned}</td><td>${d.spent}</td><td>${d.borrowed}</td><td class="${d.endDebt ? 'flag' : ''}">${d.endDebt}${d.penalty ? ` (штраф ${d.penalty})` : ''}</td></tr>`).join('')}</table>` : '<p class="muted">История появится завтра.</p>'}`;
  }

  function pReconcile() {
    const w = S.wallet; const today = w.day; const yest = w.days.length ? w.days[w.days.length - 1].day : null;
    const day = params.rday || today;
    return `<div class="card">Откройте на iPad <b>Настройки → Экранное время → Все действия</b> и сложите время в играх, YouTube и соцсетях за выбранный день. Если телефоны сына на той же учётной записи, включите «Учёт на всех устройствах».</div>
      <div class="row">${[today, yest].filter(Boolean).map((d) => `<button class="btn ${d === day ? 'sel' : ''}" data-a="rday" data-d="${d}">${d === today ? 'Сегодня' : 'Вчера'}</button>`).join('')}</div>
      <div class="card">Задекларировано в приложении за ${day.split('-').reverse().join('.')}: <b>${C.declaredMinutes(w, day)} мин</b>
      <label class="f">Фактически по «Экранному времени», мин <input type="number" id="actual" inputmode="numeric" min="0"></label>
      <p class="small muted">Допуск ${S.settings.reconcileTolerance} мин. Превышение × ${S.settings.penaltyMultiplier} уходит в долг. Совет: сначала поговорите, потом начисляйте.</p>
      <button class="btn primary" data-a="doRec" data-d="${day}">Сверить</button></div>
      <h2>Журнал сверок</h2>${S.wallet.ledger.filter((l) => l.type === 'penalty' || l.type === 'reconcile').slice(-10).reverse().map((l) => `<div class="small">${fmtTime(l.ts)} — ${esc(l.note)}${l.min ? `, штраф <b class="flag">${l.min}</b>` : ''}</div>`).join('') || '<p class="muted small">Пока не было.</p>'}`;
  }
  actions.rday = (d) => go('parent', { tab: 'rec', rday: d.d });
  actions.doRec = (d) => { const v = +document.getElementById('actual').value; if (!(v >= 0)) return; const r = C.reconcile(S.wallet, S.settings, d.d, v); save(); go('parent', { tab: 'rec', rday: d.d }); alertBox(r.penalty ? `Недекларировано ${r.extra} мин сверх допуска → штраф ${r.penalty} мин в долг.` : 'Сходится, штрафа нет.'); };

  // устный зачёт: родитель задаёт вопросы вслух по «освоенным» темам
  function pQuiz() {
    if (!params.quiz) {
      const mastered = C.SKILL_IDS.filter((id) => S.progress[id].r >= 3);
      return `<div class="card">Пять устных вопросов по темам, которые приложение считает освоенными (${mastered.length ? mastered.map((id) => C.SKILLS[id].title).join(', ') : 'пока нет, возьмём все'}). Задайте вопрос вслух, без бумаги и подсказок, и отметьте результат. Не справился — уровень темы снижается.</div>
        <button class="btn primary big" data-a="quizStart">Начать зачёт</button>
        <h2>Прошлые зачёты</h2>${S.quizzes.slice(-8).reverse().map((q) => `<div class="small">${fmtTime(q.ts)} — ${q.passed}/${q.total}</div>`).join('') || '<p class="muted small">Пока не было.</p>'}`;
    }
    const q = params.quiz; const it = q.items[q.i];
    if (!it) { return `<div class="card"><b>Итог: ${q.passed} из ${q.items.length}</b></div><button class="btn primary" data-a="ptab" data-t="quiz">Готово</button>`; }
    const ans = it.kind === 'steps' ? it.answer : it.answer;
    return `<div class="lbl">Вопрос ${q.i + 1} из ${q.items.length} · ${esc(C.SKILLS[it.skill].title)}</div>
      <div class="task long">${esc(it.prompt)}${it.kind === 'steps' ? '\n' + esc(it.steps[it.steps.length - 1].prompt) : ''}</div>
      <div class="card small">Ответ: <b>${esc(isNaN(+ans) || String(ans).includes('/') ? ans : C.fmt(+ans))}</b><br>${esc(it.explain)}</div>
      <div class="grid2"><button class="btn big" data-a="quizMark" data-ok="1">Ответил</button><button class="btn big danger" data-a="quizMark" data-ok="0">Не ответил</button></div>`;
  }
  actions.quizStart = () => {
    let ids = C.SKILL_IDS.filter((id) => S.progress[id].r >= 3 && id !== 'estimate' && id !== 'finderror'); if (!ids.length) ids = C.SKILL_IDS.filter((id) => id !== 'estimate');
    const items = Array.from({ length: 5 }, () => { const id = ids[Math.floor(Math.random() * ids.length)]; return C.makeItem(id, Math.max(1, Math.round(S.progress[id].r) - 1)); });
    go('parent', { tab: 'quiz', quiz: { items, i: 0, passed: 0 } });
  };
  actions.quizMark = (d) => {
    const q = params.quiz; const it = q.items[q.i];
    if (d.ok === '1') q.passed++; else { const p = S.progress[it.skill]; p.r = Math.max(1, p.r - 1.5); }
    q.i++; if (q.i >= q.items.length) { S.quizzes.push({ ts: Date.now(), passed: q.passed, total: q.items.length }); save(); }
    go('parent', { tab: 'quiz', quiz: q });
  };

  function pSkills() {
    const en = new Set(S.settings.enabledSkills);
    return `<div class="card small">Уровень 1–5 подстраивается автоматически: верно — растёт, ошибка — снижается. Слабые темы выпадают чаще.</div>
      ${C.SKILL_IDS.map((id) => { const p = S.progress[id]; const acc = p.n ? Math.round(100 * p.ok / p.n) : null; return `<label class="f"><span><b>${esc(C.SKILLS[id].title)}</b><br><span class="small muted"><span class="lvl"><i style="width:${(p.r - 1) / 4 * 100}%"></i></span>уровень ${p.r.toFixed(1)}${acc !== null ? ` · верно ${acc}% из ${p.n}` : ''}</span></span><input type="checkbox" data-a="toggleSkill" data-id="${id}" ${en.has(id) ? 'checked' : ''}></label>`; }).join('')}`;
  }
  actions.toggleSkill = (d, el) => { const set = new Set(S.settings.enabledSkills); if (el.checked) set.add(d.id); else set.delete(d.id); if (!set.size) { el.checked = true; return; } S.settings.enabledSkills = C.SKILL_IDS.filter((x) => set.has(x)); save(); };

  const NUM_FIELDS = [
    ['tasksPerSession', 'Задач в сессии', 1, 20], ['minutesPerSession', 'Минут за сессию', 1, 120], ['maxEarnPerDay', 'Максимум заработка в день, мин', 0, 600],
    ['dailyFreeMinutes', 'Бесплатные минуты в день', 0, 240], ['borrowDailyCap', 'Кредит в день, мин', 0, 120], ['debtLimit', 'Долг, при котором кредит закрывается', 0, 600],
    ['interestRate', 'Процент за ночь (0,2 = 20%)', 0, 1, 0.05], ['penaltyMultiplier', 'Штраф за недекларированные минуты, ×', 1, 5, 0.5], ['reconcileTolerance', 'Допуск при сверке, мин', 0, 60],
    ['checkProbability', 'Доля контрольных вопросов «как решал» (0–1)', 0, 1, 0.1]];
  function pSettings() {
    const s = S.settings;
    return `<div class="card">
      ${NUM_FIELDS.map(([k, l, mn, mx, st]) => `<label class="f">${l}<input type="number" data-a="noop" data-set="${k}" min="${mn}" max="${mx}" step="${st || 1}" value="${s[k]}"></label>`).join('')}
      <label class="f">Лимит времени на задачу<select data-set="timeMode">${[['off', 'выключен'], ['soft', 'мягкий'], ['normal', 'обычный'], ['strict', 'строгий']].map(([v, l]) => `<option value="${v}" ${s.timeMode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Класс<select data-set="grade">${[4, 5, 6].map((g) => `<option ${s.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      </div>
      <h2>Последствия долга</h2><div class="card">
      <label class="f"><span><b>Сначала погаси</b><br><span class="small muted">День закончился с долгом — назавтра тратить и брать кредит нельзя, пока долг не погашен</span></span><input type="checkbox" data-rule="ruleRepayFirst" ${s.ruleRepayFirst ? 'checked' : ''}></label>
      <label class="f"><span><b>Кредитный рейтинг</b><br><span class="small muted">Каждый день с долгом снижает лимит кредита; 3 чистых дня возвращают ступень</span></span><input type="checkbox" data-rule="ruleCreditRating" ${s.ruleCreditRating ? 'checked' : ''}></label>
      <label class="f"><span><b>Эскалация</b><br><span class="small muted">Второй день с долгом за неделю — «вечер без гаджетов» (показывается ребёнку)</span></span><input type="checkbox" data-rule="ruleEscalation" ${s.ruleEscalation ? 'checked' : ''}></label></div>
      <h2>Ручная корректировка</h2><div class="card row"><input type="number" id="adj" style="width:100px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--surface2)" placeholder="±мин"><button class="btn" data-a="adjBal">На баланс</button><button class="btn" data-a="adjDebt">В долг</button></div>
      <h2>Данные</h2><div class="card row"><button class="btn" data-a="exportData">Сохранить копию</button><button class="btn" data-a="changePin">Сменить PIN</button><button class="btn danger" data-a="resetAll">Сбросить всё</button></div>
      <p class="small muted">Версия 0.1 · данные только на этом устройстве.</p>`;
  }
  actions.noop = () => {};
  $app.addEventListener('change', (e) => {
    const t = e.target; if (!S) return;
    if (t.dataset.set) { const k = t.dataset.set; let v = t.tagName === 'SELECT' ? t.value : parseFloat(String(t.value).replace(',', '.')); if (k === 'grade') v = +v; if (t.type === 'number') { if (isNaN(v)) return; v = Math.min(+t.max, Math.max(+t.min, v)); } S.settings[k] = v; save(); }
    if (t.dataset.rule) { S.settings[t.dataset.rule] = t.checked; save(); }
  });
  actions.adjBal = () => { const v = parseInt(document.getElementById('adj').value, 10); if (!v) return; S.wallet.balance = Math.max(0, S.wallet.balance + v); S.wallet.ledger.push({ ts: Date.now(), type: 'adjust', min: v, note: 'родитель: баланс' }); save(); alertBox(`Баланс: ${S.wallet.balance}`); };
  actions.adjDebt = () => { const v = parseInt(document.getElementById('adj').value, 10); if (!v) return; S.wallet.debt = Math.max(0, S.wallet.debt + v); S.wallet.ledger.push({ ts: Date.now(), type: 'adjust', min: v, note: 'родитель: долг' }); save(); alertBox(`Долг: ${S.wallet.debt}`); };
  actions.exportData = () => { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `uchis-${C.dayKey()}.json`; a.click(); };
  actions.changePin = () => { const p = prompt('Новый PIN (4 цифры)'); if (p && /^\d{4}$/.test(p)) { S.pinHash = hash(p); save(); alertBox('PIN изменён'); } };
  actions.resetAll = () => { if (prompt('Чтобы сбросить все данные, напишите: СБРОС') === 'СБРОС') { localStorage.removeItem(KEY); S = null; render(); } };

  setInterval(() => { if (S && view === 'home') { const before = S.wallet.day; tick(); if (S.wallet.day !== before) render(); } }, 60000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
