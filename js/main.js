/* =========================================================================
   EXPEDICIÓN ASTURIAS '26 — UI
   ========================================================================= */
(() => {
  'use strict';
  const T = window.TRIP;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const byId = Object.fromEntries(T.members.map(m => [m.id, m]));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }
  window.astToast = toast;

  /* ---------- Nav ---------- */
  const nav = $('#nav');
  const navToggle = $('#nav-toggle');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  navToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', open);
  });
  $$('#nav-links a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
  }));
  const navLinks = $$('#nav-links a');
  const sectionObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => sectionObs.observe(s));

  /* ---------- Countdown ---------- */
  const target = new Date(T.departure).getTime();
  const cdEls = Object.fromEntries($$('.cd-num').map(el => [el.dataset.unit, el]));
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const diff = target - Date.now();
    if (diff <= 0) {
      $('.countdown-grid').hidden = true;
      $('.countdown-label').hidden = true;
      $('.countdown-done').hidden = false;
      document.title = "Expedición Asturias '26 · ¡Estamos allí!";
      return false;
    }
    const s = Math.floor(diff / 1000);
    const vals = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
    for (const k in vals) {
      const v = pad(vals[k]);
      if (cdEls[k].textContent !== v) {
        cdEls[k].textContent = v;
        cdEls[k].classList.remove('tick');
        void cdEls[k].offsetWidth;
        cdEls[k].classList.add('tick');
      }
    }
    return true;
  }
  if (tick()) {
    const iv = setInterval(() => { if (!tick()) clearInterval(iv); }, 1000);
  }

  /* ---------- Hero snow ---------- */
  (function snow() {
    const c = $('#snow');
    if (!c || reduceMotion) return;
    const ctx = c.getContext('2d');
    let w, h, flakes = [], running = true, raf;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.offsetWidth; h = c.offsetHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(160, w * h / 9000));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 2.2 + .6, s: Math.random() * .6 + .3, o: Math.random() * .6 + .3, p: Math.random() * Math.PI * 2,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.s * (f.r * .7);
        f.p += .01;
        f.x += Math.sin(f.p) * .4;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.globalAlpha = f.o;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      if (running) raf = requestAnimationFrame(draw);
    };
    resize();
    addEventListener('resize', resize);
    new IntersectionObserver(([e]) => {
      running = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (running) draw();
    }).observe(c);
  })();

  /* ---------- Crew ---------- */
  const tilts = ['-2.5deg', '1.8deg', '-1.2deg', '2.6deg'];
  $('#crew').innerHTML = T.members.map((m, i) => `
    <article class="member ${m.out ? 'is-out' : ''}" data-reveal style="--tilt:${tilts[i % 4]};--d:${i * .12}s;--accent:${m.color}">
      <div class="member-photo">
        <img src="${m.photo}" alt="${esc(m.name)}" loading="lazy" style="object-position:${m.focus}">
        <span class="member-num">#0${i + 1}</span>
        ${m.out ? `
          <svg class="member-x" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true">
            <path d="M12 14 L88 111"/><path d="M88 14 L12 111"/>
          </svg>
          <span class="member-crutch" aria-hidden="true">🩼</span>
          <span class="member-stamp">Baja médica<small>esguince · no viaja</small></span>` : ''}
      </div>
      <div class="member-body">
        <h3 class="member-name">${esc(m.name)}</h3>
        <p class="member-nick">“${esc(m.nick)}”</p>
        <p class="member-role">${esc(m.role)}</p>
        <ul class="member-tags">${m.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
    </article>`).join('');

  /* ---------- Stats ---------- */
  $('#counters').innerHTML = T.counters.map(c => `
    <div class="counter"><span class="counter-num" data-count="${c.value}" data-suffix="${c.suffix || ''}">0</span><span class="counter-label">${esc(c.label)}</span></div>`).join('');

  $('#stats-grid').innerHTML = Object.entries(T.stats.people).map(([id, p], i) => {
    const m = byId[id];
    return `
    <article class="stat-card" data-reveal style="--accent:${m.color};--d:${i * .12}s">
      <div class="stat-top">
        <img class="stat-avatar" src="${m.face}" alt="" loading="lazy">
        <div><h3 class="stat-name">${esc(m.name)}</h3><p class="stat-nick">${esc(m.nick)}</p></div>
      </div>
      <div class="ring-wrap">
        <div class="ring" style="--p:${p.survival}">
          <svg viewBox="0 0 100 100"><circle class="ring-bg" cx="50" cy="50" r="42"/><circle class="ring-fg" cx="50" cy="50" r="42"/></svg>
          <span class="ring-val">${p.survival}%</span>
        </div>
        <div class="ring-text"><strong>Prob. de supervivencia</strong><p>${esc(p.survivalNote)}</p></div>
      </div>
      <ul class="bars">
        ${T.stats.labels.map((l, j) => {
          const v = p.values[l.key];
          const over = (p.overflow || []).includes(l.key);
          return `<li class="bar-row ${over ? 'is-over' : ''}" style="--i:${j}">
            <span>${esc(l.label)}</span><span class="bar-val">${over ? 'ERROR' : v}</span>
            <div class="bar"><div class="bar-fill" style="--v:${Math.max(v, 2)}%"></div></div>
          </li>`;
        }).join('')}
      </ul>
      <div class="stat-traits">
        <div class="trait"><b>Superpoder</b>${esc(p.power)}</div>
        <div class="trait weak"><b>Kryptonita</b>${esc(p.weakness)}</div>
      </div>
    </article>`;
  }).join('');

  const lidia = byId.lidia;
  if (lidia) {
    $('#stats-out').innerHTML = `
      <img src="${lidia.face}" alt="">
      <div><h3>${esc(lidia.name)} — fuera de combate</h3><p>Stats congeladas hasta nuevo aviso del traumatólogo.</p></div>
      <div class="stats-out-stats">
        <div><strong>4%</strong><span>Movilidad</span></div>
        <div><strong>100%</strong><span>Ganas de ir</span></div>
        <div><strong>∞</strong><span>Envidia</span></div>
      </div>`;
  }

  function animateCount(el) {
    const end = +el.dataset.count;
    const suffix = el.dataset.suffix;
    if (reduceMotion || end === 0) { el.textContent = end.toLocaleString('es-ES') + suffix; return; }
    const dur = 1600, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(end * e).toLocaleString('es-ES') + (k === 1 ? suffix : '');
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Quotes ---------- */
  const quotesEl = $('#quotes');
  function quoteFig(q, i, locked) {
    const m = byId[q.who];
    return `
      <figure class="quote ${m.out ? 'is-out' : ''} ${locked ? 'is-locked' : ''}" style="--accent:${m.color};--i:${i}">
        <blockquote>${esc(q.text)}</blockquote>
        <figcaption><img src="${m.face}" alt=""><div><b>${esc(m.name)}</b><span>${esc(m.nick)}</span></div></figcaption>
        ${locked ? '<div class="quote-lock"><span>🔒</span><span>Se desbloquea a la vuelta</span><small>Cuando se les pase la resaca</small></div>' : ''}
      </figure>`;
  }
  function renderQuotes(which) {
    if (which === 'after' && !T.quotes.after.length) {
      quotesEl.innerHTML = T.members.filter(m => !m.out).map((m, i) =>
        quoteFig({ who: m.id, text: 'Pues al final no ha estado tan mal, aunque lo del oso todavía no lo he superado y el cachopo me sigue pesando.' }, i, true)
      ).join('');
      return;
    }
    quotesEl.innerHTML = T.quotes[which].map((q, i) => quoteFig(q, i, false)).join('');
  }
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => { t.classList.toggle('is-active', t === tab); t.setAttribute('aria-selected', t === tab); });
    renderQuotes(tab.dataset.tab);
  }));
  renderQuotes('before');

  /* ---------- Bets ---------- */
  const form = $('#bets-form');
  const resultLabel = r => r === true ? '✅ Ha pasado' : r === false ? '❌ No ha pasado' : '';
  $('#bets-list').innerHTML = T.bets.map(b => `
    <label class="bet ${b.result === true ? 'won' : b.result === false ? 'lost' : ''}">
      <input type="checkbox" name="bet" value="${b.id}">
      <span class="bet-inner">
        <span class="bet-text">${esc(b.text)}</span>
        <span class="bet-odds">${b.odds.toFixed(2)}</span>
        ${b.result != null ? `<span class="bet-result">${resultLabel(b.result)}</span>` : ''}
      </span>
    </label>`).join('');
  const betById = Object.fromEntries(T.bets.map(b => [b.id, b]));
  const fmtMoney = n => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const fmtOdds = n => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function readSlip() {
    const picks = $$('input[name=bet]:checked', form).map(i => betById[i.value]);
    const mode = form.mode.value;
    const stake = Math.max(0, Math.min(1000, Math.floor(+form.stake.value || 0)));
    let bettor = form.bettor.value;
    if (bettor === 'otro') bettor = form.bettorOther.value.trim() || 'Anónimo';
    const combo = picks.reduce((a, b) => a * b.odds, 1);
    const win = mode === 'combo' ? stake * combo : picks.reduce((a, b) => a + stake * b.odds, 0);
    const total = mode === 'combo' ? stake : stake * picks.length;
    return { picks, mode, stake, bettor, combo, win, total };
  }

  let lastCount = 0;
  function updateSlip() {
    const s = readSlip();
    const items = $('#slip-items');
    items.innerHTML = s.picks.length
      ? s.picks.map(p => `<li><span>${esc(p.text)}</span><b>${fmtOdds(p.odds)}</b></li>`).join('')
      : '<li class="slip-empty">Toca una apuesta para añadirla.</li>';
    const count = $('#slip-count');
    count.textContent = s.picks.length;
    if (s.picks.length !== lastCount) { count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump'); lastCount = s.picks.length; }
    $('#odds-label').textContent = s.mode === 'combo' ? 'Cuota total' : `Total apostado`;
    $('#slip-odds').textContent = s.picks.length ? (s.mode === 'combo' ? fmtOdds(s.combo) : fmtMoney(s.total)) : '—';
    $('#slip-win').textContent = s.picks.length && s.stake ? fmtMoney(s.win) : '—';
    $('#stake-hint').textContent = s.mode === 'combo' ? '(€)' : '(€ por apuesta)';
    $('#slip-submit').disabled = !s.picks.length || !s.stake;
    $('#bettor-other-wrap').hidden = form.bettor.value !== 'otro';
  }
  form.addEventListener('input', updateSlip);
  form.addEventListener('change', updateSlip);
  $$('[data-stake]', form).forEach(b => b.addEventListener('click', () => { form.stake.value = b.dataset.stake; updateSlip(); }));
  updateSlip();

  const TICKETS_KEY = 'ast26-tickets';
  const loadTickets = () => { try { return JSON.parse(localStorage.getItem(TICKETS_KEY)) || []; } catch { return []; } };
  const saveTickets = t => { try { localStorage.setItem(TICKETS_KEY, JSON.stringify(t)); } catch { /* sin storage */ } };

  function ticketText(t) {
    const lines = [
      `🎟️ Boleto ${t.id} · Expedición Asturias '26`,
      `Apostante: ${t.bettor}`,
      `Modo: ${t.mode === 'combo' ? 'Combinada' : 'Simples'}`,
      ...t.picks.map(id => `• ${betById[id].text} (${fmtOdds(betById[id].odds)})`),
      t.mode === 'combo'
        ? `Apuesta: ${fmtMoney(t.stake)} · Cuota: ${fmtOdds(t.combo)} · Ganancia potencial: ${fmtMoney(t.win)}`
        : `Apuesta: ${fmtMoney(t.stake)} x ${t.picks.length} · Ganancia potencial: ${fmtMoney(t.win)}`,
      '',
      location.href.split('#')[0] + '#apuestas',
    ];
    return lines.join('\n');
  }

  function ticketStatus(t) {
    const res = t.picks.map(id => betById[id] ? betById[id].result : null);
    if (t.mode === 'combo') {
      if (res.some(r => r === false)) return 'lost';
      if (res.every(r => r === true)) return 'won';
      return 'pending';
    }
    if (res.every(r => r != null)) return res.some(r => r === true) ? 'won' : 'lost';
    return 'pending';
  }

  const modal = $('#ticket-modal');
  let currentTicket = null;
  function openTicket(t) {
    currentTicket = t;
    const date = new Date(t.date);
    $('#ticket').innerHTML = `
      <div class="ticket-head">
        <div><h3 id="ticket-title">Casa Cachopo<br>Apuestas</h3><small>Expedición Asturias '26</small></div>
        <span class="ticket-id">${t.id}</span>
      </div>
      <div class="ticket-meta"><span>${esc(t.bettor)}</span><span>${date.toLocaleDateString('es-ES')} · ${date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span></div>
      <ul>${t.picks.map(id => `<li><span>${esc(betById[id].text)}</span><b>${fmtOdds(betById[id].odds)}</b></li>`).join('')}</ul>
      <div class="ticket-total">
        <div><span>Modo</span><b>${t.mode === 'combo' ? 'Combinada' : 'Simples'}</b></div>
        <div><span>Apostado</span><b>${fmtMoney(t.mode === 'combo' ? t.stake : t.stake * t.picks.length)}</b></div>
        ${t.mode === 'combo' ? `<div><span>Cuota</span><b>${fmtOdds(t.combo)}</b></div>` : ''}
        <div><span>Ganancia potencial</span><span class="big">${fmtMoney(t.win)}</span></div>
      </div>
      <div class="barcode"></div>
      <span class="ticket-stamp">VÁLIDO</span>`;
    modal.hidden = false;
    $('#ticket-share').focus();
  }
  const closeModal = () => { modal.hidden = true; };
  $$('[data-close]', modal).forEach(el => el.addEventListener('click', closeModal));

  form.addEventListener('submit', e => {
    e.preventDefault();
    const s = readSlip();
    if (!s.picks.length || !s.stake) return;
    const t = {
      id: 'AST-' + Math.random().toString(36).slice(2, 7).toUpperCase(),
      date: Date.now(), bettor: s.bettor, mode: s.mode, stake: s.stake,
      picks: s.picks.map(p => p.id), combo: s.combo, win: s.win,
    };
    const all = loadTickets();
    all.unshift(t);
    saveTickets(all.slice(0, 30));
    renderTickets();
    openTicket(t);
  });

  $('#ticket-share').addEventListener('click', async () => {
    if (!currentTicket) return;
    const text = ticketText(currentTicket);
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  });
  $('#ticket-copy').addEventListener('click', async () => {
    if (!currentTicket) return;
    try { await navigator.clipboard.writeText(ticketText(currentTicket)); toast('📋 Boleto copiado. Pégalo en el grupo.'); }
    catch { toast('No se ha podido copiar 😕'); }
  });

  function renderTickets() {
    const all = loadTickets();
    $('#my-tickets').hidden = !all.length;
    const labels = { won: 'Ganado', lost: 'Perdido', pending: 'Pendiente' };
    $('#my-tickets-list').innerHTML = all.map(t => {
      const st = ticketStatus(t);
      return `<article class="mini-ticket ${st}" data-id="${t.id}">
        <header><span>${t.id} · ${esc(t.bettor)}</span><span class="status">${labels[st]}</span></header>
        <ul>${t.picks.filter(id => betById[id]).map(id => `<li>${esc(betById[id].text)} (${fmtOdds(betById[id].odds)})</li>`).join('')}</ul>
        <footer><span>${t.mode === 'combo' ? 'Combinada' : 'Simples'} · ${fmtMoney(t.stake)}</span><span>→ ${fmtMoney(t.win)}</span></footer>
        <button class="del" type="button" data-del="${t.id}">borrar</button>
      </article>`;
    }).join('');
  }
  $('#my-tickets-list').addEventListener('click', e => {
    const del = e.target.closest('[data-del]');
    if (del) {
      saveTickets(loadTickets().filter(t => t.id !== del.dataset.del));
      renderTickets();
      return;
    }
    const card = e.target.closest('.mini-ticket');
    if (card) {
      const t = loadTickets().find(x => x.id === card.dataset.id);
      if (t) openTicket(t);
    }
  });
  renderTickets();

  /* ---------- Gallery ---------- */
  const icons = {
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="4"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.5 21 7.5v9l-5.5-3"/></svg>',
  };
  const gallery = $('#gallery');
  gallery.innerHTML = T.gallery.map((g, i) => {
    const span = g.span || '';
    if (g.type === 'placeholder') {
      return `<figure class="g-item g-placeholder ${span}" data-reveal style="--d:${(i % 4) * .08}s">
        ${icons[g.icon] || icons.camera}
        <small>${g.icon === 'video' ? 'Vídeo pendiente' : 'Foto pendiente'}</small>
        <p>${esc(g.caption)}</p>
      </figure>`;
    }
    const media = g.type === 'video'
      ? `<video src="${g.src}" muted loop playsinline preload="metadata"></video>`
      : `<img src="${g.src}" alt="${esc(g.caption)}" loading="lazy">`;
    return `<figure class="g-item ${span}" data-reveal style="--d:${(i % 4) * .08}s">
      <button class="g-media" type="button" data-idx="${i}" aria-label="Ampliar: ${esc(g.caption)}">${media}</button>
      ${g.teaser ? '<span class="g-badge">Teaser</span>' : ''}
      <figcaption>${esc(g.caption)}</figcaption>
    </figure>`;
  }).join('');
  $$('video', gallery).forEach(v => {
    v.parentElement.addEventListener('mouseenter', () => v.play().catch(() => {}));
    v.parentElement.addEventListener('mouseleave', () => v.pause());
  });

  const lb = $('#lightbox');
  const lbFig = $('#lightbox-figure');
  gallery.addEventListener('click', e => {
    const btn = e.target.closest('.g-media');
    if (!btn) return;
    const g = T.gallery[+btn.dataset.idx];
    lbFig.innerHTML = (g.type === 'video'
      ? `<video src="${g.src}" controls autoplay playsinline></video>`
      : `<img src="${g.src}" alt="${esc(g.caption)}">`) + `<figcaption>${esc(g.caption)}</figcaption>`;
    lb.hidden = false;
  });
  const closeLb = () => { lb.hidden = true; lbFig.innerHTML = ''; };
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('[data-close]')) closeLb(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!lb.hidden) closeLb();
    if (!modal.hidden) closeModal();
  });

  /* ---------- Reveal on scroll ---------- */
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('in');
      revealObs.unobserve(el);
      $$('[data-count]', el).forEach(animateCount);
      // quita el retardo escalonado para que el hover responda al instante
      setTimeout(() => el.style.setProperty('--d', '0s'), 1600);
    });
  }, { threshold: .15, rootMargin: '0px 0px -40px 0px' });
  $$('[data-reveal]').forEach(el => revealObs.observe(el));
})();
