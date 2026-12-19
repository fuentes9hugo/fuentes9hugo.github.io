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

  /* ---------- El viaje ---------- */
  const galIdx = Object.fromEntries(T.gallery.map((g, i) => [g.src, i]));
  const ruta = (g, mini) => g.type === 'video' ? g.src : `img/web/viaje/${mini ? 'mini/' : ''}${g.src}.jpg`;
  const fotoDia = (src, grande) => {
    const i = galIdx[src], g = T.gallery[i];
    return `<button class="dia-foto" type="button" data-foto="${i}" aria-label="Ampliar: ${esc(g.caption)}">
      <img src="${ruta(g, !grande)}" alt="${esc(g.caption)}" width="${g.w}" height="${g.h}" loading="lazy"></button>`;
  };
  $('#dias').innerHTML = T.days.map(d => `
    <article class="dia ${d.photos.length === 1 ? 'dia-corto' : ''}" data-reveal>
      <div class="dia-fotos">${d.photos.map((f, i) => fotoDia(f, i === 0)).join('')}</div>
      <div class="dia-texto">
        <p class="dia-fecha">Día ${d.n} <span>${esc(d.date)}</span></p>
        <h3 class="dia-titulo">${esc(d.title)}</h3>
        <ul class="dia-ruta">${d.places.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        ${d.text.map(t => `<p>${t}</p>`).join('')}
        ${d.casa ? '<a class="dia-casa" href="casa.html">👻 Lo que pasó esa noche se puede jugar</a>' : ''}
        ${T.gallery.filter(g => g.day === d.n).length > d.photos.length ? `<button class="dia-mas" type="button" data-dia="${d.n}">Todas las fotos del día</button>` : ''}
      </div>
    </article>`).join('');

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
    <div class="counter"><span class="counter-num" data-count="${c.value}" data-suffix="">0</span><span class="counter-label">${esc(c.label)}</span><span class="counter-note">${esc(c.note)}</span></div>`).join('');

  $('#stats-grid').innerHTML = Object.entries(T.stats.people).map(([id, p], i) => {
    const m = byId[id];
    return `
    <article class="stat-card" data-reveal style="--accent:${m.color};--d:${i * .12}s">
      <div class="stat-top">
        <img class="stat-avatar" src="${m.face}" alt="" loading="lazy">
        <div><h3 class="stat-name">${esc(m.name)}</h3><p class="stat-nick">${esc(m.nick)}</p></div>
      </div>
      <div class="ring-wrap">
        <div class="ring" style="--p:100">
          <svg viewBox="0 0 100 100"><circle class="ring-bg" cx="50" cy="50" r="42"/><circle class="ring-fg" cx="50" cy="50" r="42"/></svg>
          <span class="ring-val">Vivo</span>
        </div>
        <div class="ring-text"><strong>Previsto: ${p.survival}%</strong><p>${esc(p.survivalNote)}</p></div>
      </div>
      <ul class="bars">
        ${T.stats.labels.filter(l => p.values[l.key]).map((l, j) => {
          const [antes, v] = p.values[l.key];
          const over = (p.overflow || []).includes(l.key);
          return `<li class="bar-row ${over ? 'is-over' : ''}" style="--i:${j}">
            <span>${esc(l.label)}</span><span class="bar-val">${over ? 'ERROR' : `${antes == null ? 'sin prever' : antes} → <b>${v}</b>`}</span>
            <div class="bar"><div class="bar-fill" style="--v:${Math.max(v, 2)}%"></div>${antes == null || over ? '' : `<i style="left:${antes}%"></i>`}</div>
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
      <div><h3>${esc(lidia.name)} — en la lista de la próxima</h3><p>Vio el viaje por fotos, con la pata en alto.</p></div>
      <div class="stats-out-stats">
        <div><strong>4%</strong><span>Movilidad</span></div>
        <div><strong>100%</strong><span>Ganas de ir</span></div>
        <div><strong>1ª</strong><span>Para repetir</span></div>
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

  /* ---------- Citas ---------- */
  $('#quotes').innerHTML = T.quotes.map((q, i) => {
    const m = byId[q.who];
    return `
      <figure class="quote ${m.out ? 'is-out' : ''}" data-reveal style="--accent:${m.color};--d:${(i % 3) * .08}s">
        <p class="quote-antes"><span>Antes</span>${esc(q.before)}</p>
        <blockquote><span>Después</span>${esc(q.after)}</blockquote>
        <figcaption><img src="${m.face}" alt="" loading="lazy"><div><b>${esc(m.name)}</b><span>${esc(m.nick)}</span></div></figcaption>
      </figure>`;
  }).join('');

  /* ---------- Apuestas (cerradas) ---------- */
  const betById = Object.fromEntries(T.bets.map(b => [b.id, b]));
  const dosDec = n => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtMoney = n => dosDec(n) + ' €';
  const fmtOdds = dosDec;
  const pasaron = T.bets.filter(b => b.result === true);
  $('#resultados').innerHTML = [['Pasó', 'won', pasaron], ['No pasó', 'lost', T.bets.filter(b => b.result === false)], ['Pendiente', '', T.bets.filter(b => b.result == null)]]
    .filter(([, , lista]) => lista.length)
    .map(([titulo, clase, lista]) => `
      <div class="res ${clase}" data-reveal>
        <h3>${titulo} <span>${lista.length}</span></h3>
        <ul>${lista.map(b => `<li><span>${esc(b.text)}</span><b>${fmtOdds(b.odds)}</b></li>`).join('')}</ul>
      </div>`).join('');
  $('#perfecto').innerHTML = `
    <p>Quien hubiera puesto <b>5 €</b> en una combinada con las ${pasaron.length} que pasaron, ahora tendría</p>
    <strong>${fmtMoney(5 * pasaron.reduce((a, b) => a * b.odds, 1))}</strong>
    <p>No lo hizo nadie. La casa respira.</p>`;

  const TICKETS_KEY = 'ast26-tickets';
  const loadTickets = () => { try { return JSON.parse(localStorage.getItem(TICKETS_KEY)) || []; } catch { return []; } };
  const saveTickets = t => { try { localStorage.setItem(TICKETS_KEY, JSON.stringify(t)); } catch { /* sin storage */ } };

  function ticketText(t) {
    const lines = [
      `🎟️ Boleto ${t.id} · Expedición Asturias '26`,
      `Apostante: ${t.bettor}`,
      `Modo: ${t.mode === 'combo' ? 'Combinada' : 'Simples'}`,
      ...t.picks.filter(id => betById[id]).map(id => `${marca(id)} ${betById[id].text} (${fmtOdds(betById[id].odds)})`),
      t.mode === 'combo'
        ? `Apuesta: ${fmtMoney(t.stake)} · Cuota: ${fmtOdds(t.combo)}`
        : `Apuesta: ${fmtMoney(t.stake)} x ${t.picks.length}`,
      `${ESTADO[ticketStatus(t)]}: ${fmtMoney(cobro(t))}`,
      '',
      location.href.split('#')[0] + '#apuestas',
    ];
    return lines.join('\n');
  }

  const ESTADO = { won: 'Ganado', lost: 'Perdido', pending: 'Pendiente' };
  const marca = id => ({ true: '✅', false: '❌' })[betById[id].result] || '•';
  /** Lo que se cobra de verdad: en simples, solo las que pasaron. */
  function cobro(t) {
    if (t.mode === 'combo') return ticketStatus(t) === 'won' ? t.win : 0;
    return t.picks.reduce((a, id) => a + (betById[id]?.result === true ? t.stake * betById[id].odds : 0), 0);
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
      <ul>${t.picks.filter(id => betById[id]).map(id => `<li><span>${marca(id)} ${esc(betById[id].text)}</span><b>${fmtOdds(betById[id].odds)}</b></li>`).join('')}</ul>
      <div class="ticket-total">
        <div><span>Modo</span><b>${t.mode === 'combo' ? 'Combinada' : 'Simples'}</b></div>
        <div><span>Apostado</span><b>${fmtMoney(t.mode === 'combo' ? t.stake : t.stake * t.picks.length)}</b></div>
        ${t.mode === 'combo' ? `<div><span>Cuota</span><b>${fmtOdds(t.combo)}</b></div>` : ''}
        <div><span>A cobrar</span><span class="big">${fmtMoney(cobro(t))}</span></div>
      </div>
      <div class="barcode"></div>
      <span class="ticket-stamp">${ESTADO[ticketStatus(t)].toUpperCase()}</span>`;
    modal.hidden = false;
    $('#ticket-share').focus();
  }
  const closeModal = () => { modal.hidden = true; };
  $$('[data-close]', modal).forEach(el => el.addEventListener('click', closeModal));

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
    $('#my-tickets-list').innerHTML = all.map(t => {
      const st = ticketStatus(t);
      return `<article class="mini-ticket ${st}" data-id="${t.id}">
        <header><span>${t.id} · ${esc(t.bettor)}</span><span class="status">${ESTADO[st]}</span></header>
        <ul>${t.picks.filter(id => betById[id]).map(id => `<li>${marca(id)} ${esc(betById[id].text)} (${fmtOdds(betById[id].odds)})</li>`).join('')}</ul>
        <footer><span>${t.mode === 'combo' ? 'Combinada' : 'Simples'} · ${fmtMoney(t.stake)}</span><span>→ ${fmtMoney(cobro(t))}</span></footer>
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

  /* ---------- Galería ---------- */
  const gallery = $('#gallery');
  // Cada foto ocupa según su proporción (--r), así las filas cuadran sin recortar nada
  gallery.innerHTML = T.gallery.map((g, i) => `
    <button class="g-item" type="button" data-foto="${i}" style="--r:${(g.w / g.h).toFixed(3)}" aria-label="Ampliar: ${esc(g.caption)}">
      ${g.type === 'video'
        ? `<video src="${g.src}" muted loop playsinline preload="metadata"></video>`
        : `<img src="${ruta(g, true)}" alt="${esc(g.caption)}" width="${g.w}" height="${g.h}" loading="lazy">`}
      <span>${esc(g.caption)}</span>
    </button>`).join('');

  let dia = 0; // 0 = todas
  const filtros = $('#filtros');
  filtros.innerHTML = [0, ...T.days.map(d => d.n)].map(n => {
    const cuantas = T.gallery.filter(g => !n || g.day === n).length;
    return `<button type="button" data-dia="${n}">${n ? 'Día ' + n : 'Todas'} <small>${cuantas}</small></button>`;
  }).join('');
  function filtrar(n) {
    dia = n;
    $$('button', filtros).forEach(b => b.setAttribute('aria-pressed', +b.dataset.dia === n));
    $$('.g-item', gallery).forEach((el, i) => { el.hidden = n > 0 && T.gallery[i].day !== n; });
  }
  filtros.addEventListener('click', e => { const b = e.target.closest('[data-dia]'); if (b) filtrar(+b.dataset.dia); });
  $('#dias').addEventListener('click', e => {
    const b = e.target.closest('[data-dia]');
    if (b) { filtrar(+b.dataset.dia); $('#galeria').scrollIntoView(); }
  });
  filtrar(0);

  /* ---------- Visor ---------- */
  const lb = $('#lightbox');
  const lbFig = $('#lightbox-figure');
  let serie = [], pos = 0, volverA = null;
  function pintarFoto() {
    const g = T.gallery[serie[pos]];
    lbFig.innerHTML = (g.type === 'video'
      ? `<video src="${g.src}" controls autoplay playsinline></video>`
      : `<img src="${ruta(g)}" alt="${esc(g.caption)}" width="${g.w}" height="${g.h}" style="background-image:url('${ruta(g, true)}')">`) + `<figcaption>${esc(g.caption)}</figcaption>`;
    $('#lightbox-cuenta').textContent = `${pos + 1} / ${serie.length}`;
    for (const k of [1, -1]) { // deja listas las de los lados
      const v = T.gallery[serie[(pos + k + serie.length) % serie.length]];
      if (v.type !== 'video') new Image().src = ruta(v);
    }
  }
  const pasar = k => { pos = (pos + k + serie.length) % serie.length; pintarFoto(); };
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-foto]');
    if (!btn) return;
    const i = +btn.dataset.foto;
    // desde un capítulo del viaje se pasan las fotos de ese día; desde la galería, las del filtro
    const n = btn.closest('#gallery') ? dia : T.gallery[i].day;
    serie = T.gallery.map((_, x) => x).filter(x => !n || T.gallery[x].day === n);
    pos = serie.indexOf(i);
    volverA = btn;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    pintarFoto();
    $('.lightbox-close').focus({ preventScroll: true });
  });
  const closeLb = () => { lb.hidden = true; lbFig.innerHTML = ''; document.body.style.overflow = ''; volverA?.focus({ preventScroll: true }); };
  let deslizado = false;
  lb.addEventListener('click', e => {
    if (deslizado) { deslizado = false; return; }
    const paso = e.target.closest('[data-paso]');
    if (paso) pasar(+paso.dataset.paso);
    else if (!e.target.closest('img, video, figcaption')) closeLb();
  });
  let x0 = null, y0 = 0;
  lb.addEventListener('touchstart', e => { deslizado = false; x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { deslizado = true; pasar(dx < 0 ? 1 : -1); setTimeout(() => { deslizado = false; }, 350); }
  });
  addEventListener('keydown', e => {
    if (!lb.hidden) {
      if (e.key === 'ArrowRight') pasar(1);
      else if (e.key === 'ArrowLeft') pasar(-1);
      else if (e.key === 'Escape') closeLb();
      else if (e.key === 'Tab') { // el foco no sale del visor
        const b = $$('button', lb), i = b.indexOf(document.activeElement);
        e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
      } else return;
      e.stopImmediatePropagation();
    } else if (e.key === 'Escape' && !modal.hidden) closeModal();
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
  }, { threshold: .08, rootMargin: '0px 0px -40px 0px' });
  $$('[data-reveal]').forEach(el => revealObs.observe(el));
})();
