/* =========================================================================
   HUYE DEL OSO — minijuego
   ========================================================================= */
(() => {
  'use strict';
  const T = window.TRIP;
  const $ = s => document.querySelector(s);
  const byId = Object.fromEntries(T.members.map(m => [m.id, m]));
  const toast = msg => window.astToast && window.astToast(msg);

  const canvas = $('#game-canvas');
  const ctx = canvas.getContext('2d');
  const stage = $('.game-stage');
  // Dimensiones lógicas: apaisado en escritorio, vertical en móvil
  let W = 960, H = 420, GROUND = 352, PLAYER_X = 330, SS = 1;
  const GRAVITY = 2500;
  const MAX_GAP = 330;
  const START_GAP = 220;

  function fitCanvas() {
    const mobile = stage.clientWidth < 640;
    W = mobile ? 600 : 960;
    H = mobile ? 640 : 420;
    GROUND = H - 68;
    PLAYER_X = Math.round(W * (mobile ? .3 : .344));
    SS = mobile ? .8 : 1;
    canvas.style.aspectRatio = `${W} / ${H}`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvas();
  addEventListener('resize', () => {
    if (state === 'playing' || state === 'dying' || state === 'paused') return;
    const before = W;
    fitCanvas();
    if (W !== before) draw();
  });

  /* ---------- Personajes ---------- */
  const CHARS = {
    hugo: {
      shirt: '#e9b44c', pants: '#2b3a55', skin: '#e8b48f',
      jumps: 2, bearMult: 1.12, foodMult: 1,
      perk: '<b>Doble salto:</b> vive en las nubes, así que puede saltar dos veces en el aire.',
      con: '<b>Pega:</b> el oso le tiene ganas (cuota 5.50) y corre un 12% más.',
      lines: ['¿Por dónde era?', '¿Eso es un oso?', 'zzz…', 'Roge, ¿tú corres?', '¿Ya hemos llegado?'],
      deaths: [
        'A Hugo se lo ha comido el oso. Quien apostó a 5.50, que pase por caja.',
        'Hugo se paró a mirar una vaca. El oso no.',
        'Hugo preguntó "¿y ahora a dónde vamos?". El oso tenía la respuesta.',
      ],
    },
    roge: {
      shirt: '#e4572e', pants: '#1f2a24', skin: '#efc3a4',
      jumps: 1, bearMult: 1, foodMult: 1, ability: true,
      perk: '<b>Queja nuclear (Q o botón):</b> suelta una queja tan fuerte que el oso retrocede. Recarga en 10 s.',
      con: '<b>Pega:</b> ninguna. Ella dice que la pega sois vosotros.',
      lines: ['¡Qué frío, por favor!', 'Esto es culpa de Hugo', 'Odio el campo', 'Hombres…'],
      shouts: ['¡¡QUE OS CALLÉIS!!', '¡¡ESTO ES UNA MIERDA DE PLAN!!', '¡¡OSO, NO ME TOQUES!!', '¡¡HOMBRES TENÍAN QUE SER!!', '¡¡QUÉ ASCO DE BARRO!!'],
      deaths: [
        'El oso se ha comido a Roge… y la ha escupido. Demasiadas quejas.',
        'Roge se paró a quejarse del barro. El oso aprovechó.',
        'El oso es macho. Roge ya lo sabía. Y aun así.',
      ],
    },
    oscar: {
      shirt: '#3d8b5a', pants: '#24324a', skin: '#e2a988',
      jumps: 1, bearMult: 1, foodMult: 2, phone: true,
      perk: '<b>Estómago sin fondo:</b> la sidra y los cachopos le dan el doble de ventaja.',
      con: '<b>Pega:</b> le llaman del curro cada dos por tres y se frena. Se lo busca él.',
      lines: ['¿Eso es un cachopo?', 'Qué guapa la pastora…', 'Tengo hambre', 'Mañana curro…'],
      deaths: [
        'Oscar se paró a por un cachopo. El oso también tenía hambre.',
        'Oscar cogió la llamada del curro. El oso colgó por él.',
        'Oscar vio a una asturiana y se olvidó de correr.',
      ],
    },
  };

  const faces = {};
  for (const id of Object.keys(CHARS)) {
    const img = new Image();
    img.src = byId[id].face;
    faces[id] = img;
  }

  /* ---------- UI ---------- */
  const ui = {
    menu: $('#game-menu'), paused: $('#game-paused'), over: $('#game-over'), hud: $('#game-hud'),
    pick: $('#game-pick'), detail: $('#pick-detail'), score: $('#hud-score'), meter: $('#hud-meter'),
    ability: $('#hud-ability'), abilityCd: $('#hud-ability-cd'), records: $('#records'),
  };
  const best = id => +(localStorage.getItem('ast26-best-' + id) || 0);
  const setBest = (id, v) => { try { localStorage.setItem('ast26-best-' + id, v); } catch { /* */ } };

  ui.pick.innerHTML = T.members.map(m => `
    <button class="pick-card ${m.out ? 'is-out' : ''}" data-id="${m.id}" style="--accent:${m.color}" type="button">
      <img src="${m.face}" alt="">
      <b>${m.name}</b><small>${m.nick}</small>
      <span class="pick-go">${m.out ? 'Lesionada' : 'Jugar'}</span>
    </button>`).join('');

  ui.pick.addEventListener('pointerover', e => showDetail(e.target.closest('.pick-card')));
  ui.pick.addEventListener('focusin', e => showDetail(e.target.closest('.pick-card')));
  function showDetail(card) {
    if (!card) return;
    const id = card.dataset.id;
    if (id === 'lidia') {
      ui.detail.innerHTML = '<b>Lidia</b> está de baja por esguince. Ni con muletas puede huir de un oso.';
      return;
    }
    const c = CHARS[id];
    ui.detail.innerHTML = `${c.perk}<br>${c.con}`;
  }
  ui.pick.addEventListener('click', e => {
    const card = e.target.closest('.pick-card');
    if (!card) return;
    if (card.dataset.id === 'lidia') {
      card.classList.remove('nope'); void card.offsetWidth; card.classList.add('nope');
      toast('🩼 Lidia está lesionada. Elige a otro, que no corre ni con muletas.');
      return;
    }
    start(card.dataset.id);
  });

  function renderRecords() {
    ui.records.innerHTML = Object.keys(CHARS).map(id => `
      <div class="record"><img src="${byId[id].face}" alt=""><div><b>Récord ${byId[id].name}</b><span>${best(id)} m</span></div></div>`).join('');
  }
  renderRecords();

  /* ---------- Estado ---------- */
  let state = 'menu';
  let charId = 'hugo', C = CHARS.hugo;
  let player, obstacles, items, particles, popups, rings;
  let time, speed, dist, bonus, gap, invul, abilityCd, bearStun, phoneTimer, phoneLeft, bubble;
  let bgOff = 0, nextObstacle, nextItem, lastTs = 0, raf = 0, dyingT = 0, jumpHeld = false, lineTimer;
  const flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2 + .6, s: Math.random() * 40 + 30 }));

  function reset() {
    player = { y: GROUND, vy: 0, onGround: true, jumpsLeft: C.jumps, phase: 0, stumble: 0 };
    obstacles = []; items = []; particles = []; popups = []; rings = [];
    time = 0; speed = 380; dist = 0; bonus = 0; gap = START_GAP; invul = 0; abilityCd = 0; bearStun = 0;
    phoneTimer = 14 + Math.random() * 6; phoneLeft = 0; bubble = null; lineTimer = 4 + Math.random() * 4;
    nextObstacle = 700; nextItem = 900;
  }

  function show(el, on) { el.hidden = !on; }

  function start(id) {
    charId = id; C = CHARS[id];
    fitCanvas();
    reset();
    state = 'playing';
    show(ui.menu, false); show(ui.over, false); show(ui.paused, false); show(ui.hud, true);
    show(ui.ability, !!C.ability);
    say('¡Corre!', 1.2);
    lastTs = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    stage.focus({ preventScroll: true });
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    show(ui.paused, true);
  }
  function resume() {
    if (state !== 'paused') return;
    state = 'playing';
    show(ui.paused, false);
    lastTs = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function toMenu() {
    state = 'menu';
    cancelAnimationFrame(raf);
    show(ui.paused, false); show(ui.over, false); show(ui.hud, false); show(ui.ability, false);
    show(ui.menu, true);
    reset();
    draw();
  }

  function gameOver() {
    state = 'over';
    show(ui.hud, false); show(ui.ability, false);
    const meters = Math.floor(dist + bonus);
    const prev = best(charId);
    const record = meters > prev;
    if (record) setBest(charId, meters);
    $('#over-face').src = byId[charId].face;
    $('#over-title').textContent = charId === 'hugo' ? '¡Se lo han comido!' : '¡Te pilló el oso!';
    $('#over-msg').textContent = C.deaths[Math.floor(Math.random() * C.deaths.length)];
    $('#over-meters').textContent = meters;
    $('#over-best').textContent = Math.max(prev, meters);
    $('#over-record').hidden = !record;
    const text = `🐻 He huido ${meters} m del oso con ${byId[charId].name} en la Expedición Asturias '26. ¿Lo superas? ${location.href.split('#')[0]}#juego`;
    $('#over-share').href = 'https://wa.me/?text=' + encodeURIComponent(text);
    show(ui.over, true);
    renderRecords();
  }

  /* ---------- Acciones ---------- */
  function jump() {
    if (state !== 'playing') return;
    if (player.onGround) {
      player.vy = -860; player.onGround = false; player.jumpsLeft = C.jumps - 1;
      dust(PLAYER_X, GROUND, 6);
    } else if (player.jumpsLeft > 0) {
      player.vy = -760; player.jumpsLeft--;
      for (let i = 0; i < 8; i++) particles.push({ x: PLAYER_X, y: player.y, vx: (Math.random() - .5) * 200, vy: Math.random() * 120, life: .5, max: .5, r: 3, color: '#ffffff' });
    }
  }
  function releaseJump() { if (player && player.vy < -380) player.vy = -380; }

  function ability() {
    if (state !== 'playing' || !C.ability || abilityCd > 0) return;
    abilityCd = 10;
    bearStun = 1.4;
    gap = Math.min(MAX_GAP, gap + 140);
    rings.push({ r: 10, life: .7 }, { r: 0, life: .9 });
    say(C.shouts[Math.floor(Math.random() * C.shouts.length)], 1.6, true);
    shake();
  }

  function say(text, dur = 1.4, loud = false) { bubble = { text, t: dur, loud }; }
  function shake() { stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); }
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: -Math.random() * 160 - 40, vy: -Math.random() * 120, life: .5, max: .5, r: Math.random() * 3 + 2, color: 'rgba(160,130,90,.8)' });
  }
  function popup(text, x, y, color) { popups.push({ text, x, y, t: 1, color }); }

  /* ---------- Input ---------- */
  stage.tabIndex = 0;
  const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
  addEventListener('keydown', e => {
    if (state === 'playing') {
      if (JUMP_KEYS.includes(e.code)) { e.preventDefault(); if (!e.repeat) { jumpHeld = true; jump(); } }
      else if (e.code === 'KeyQ' || e.code === 'KeyE') { e.preventDefault(); ability(); }
      else if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); pause(); }
    } else if (state === 'paused' && inView && (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Space')) {
      e.preventDefault(); resume();
    } else if (state === 'over' && e.code === 'Enter' && inView) {
      e.preventDefault(); start(charId);
    }
  });
  addEventListener('keyup', e => { if (JUMP_KEYS.includes(e.code) && jumpHeld) { jumpHeld = false; releaseJump(); } });
  canvas.addEventListener('pointerdown', e => { if (state === 'playing') { e.preventDefault(); jumpHeld = true; jump(); } });
  addEventListener('pointerup', () => { if (jumpHeld) { jumpHeld = false; releaseJump(); } });
  ui.ability.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ability(); });
  $('#hud-pause').addEventListener('click', pause);
  $('#btn-resume').addEventListener('click', resume);
  $('#btn-quit').addEventListener('click', toMenu);
  $('#btn-retry').addEventListener('click', () => start(charId));
  $('#btn-change').addEventListener('click', toMenu);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  let inView = false;
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!inView) pause();
  }, { threshold: .25 }).observe(stage);

  /* ---------- Bucle ---------- */
  function loop(ts) {
    const dt = Math.min(.033, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state === 'playing') update(dt);
    else if (state === 'dying') updateDying(dt);
    draw();
    if (state === 'playing' || state === 'dying') raf = requestAnimationFrame(loop);
  }

  function update(dt) {
    time += dt;
    speed = Math.min(860, 380 + time * 7) * SS;
    const move = speed * dt;
    bgOff += move;
    dist += move / 45 / SS;

    // Física jugador
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y >= GROUND) {
      if (!player.onGround) dust(PLAYER_X, GROUND, 4);
      player.y = GROUND; player.vy = 0; player.onGround = true; player.jumpsLeft = C.jumps;
    }
    player.phase += dt * speed / 38;
    if (player.stumble > 0) player.stumble -= dt;
    if (invul > 0) invul -= dt;
    if (abilityCd > 0) abilityCd = Math.max(0, abilityCd - dt);

    // Oscar: llamadas del curro
    if (C.phone) {
      if (phoneLeft > 0) {
        phoneLeft -= dt;
        gap -= 34 * dt;
      } else if ((phoneTimer -= dt) <= 0) {
        phoneLeft = 1.8; phoneTimer = 16 + Math.random() * 8;
        say('📞 ¡Llamada del curro!', 1.8);
      }
    }

    // Frases random
    if ((lineTimer -= dt) <= 0 && !bubble) {
      say(C.lines[Math.floor(Math.random() * C.lines.length)], 1.5);
      lineTimer = 7 + Math.random() * 6;
    }
    if (bubble && (bubble.t -= dt) <= 0) bubble = null;

    // El oso se acerca
    if (bearStun > 0) { bearStun -= dt; gap += 40 * dt; }
    else gap -= (7 + time * .22) * C.bearMult * dt;
    gap = Math.min(gap, MAX_GAP);

    // Spawns
    nextObstacle -= move;
    if (nextObstacle <= 0) {
      const r = Math.random();
      const type = time < 8 ? (r < .6 ? 'rock' : 'log') : r < .32 ? 'rock' : r < .58 ? 'log' : r < .8 ? 'cow' : 'fence';
      const dims = { rock: [46, 34], log: [72, 30], cow: [100, 64], fence: [40, 54] }[type];
      obstacles.push({ type, x: W + 40, w: dims[0], h: dims[1], hit: false, seed: Math.random() });
      nextObstacle = speed * (0.85 + Math.random() * 0.9) + 120;
    }
    nextItem -= move;
    if (nextItem <= 0) {
      const type = Math.random() < .62 ? 'sidra' : 'cachopo';
      items.push({ type, x: W + 40, y: GROUND - 50 - Math.random() * 150, t: Math.random() * 6 });
      nextItem = speed * (1.1 + Math.random() * 1.6);
    }

    // Colisiones
    const px1 = PLAYER_X - 15, px2 = PLAYER_X + 15, py1 = player.y - 88, py2 = player.y;
    for (const o of obstacles) {
      o.x -= move;
      if (o.hit || invul > 0) continue;
      const ox1 = o.x + 6, ox2 = o.x + o.w - 6, oy1 = GROUND - o.h + 6;
      if (px2 > ox1 && px1 < ox2 && py2 > oy1) {
        o.hit = true;
        gap -= 75;
        invul = 1;
        player.stumble = .35;
        popup(o.type === 'cow' ? '¡MUUU!' : '¡AY!', PLAYER_X, player.y - 120, '#ff8a6b');
        for (let i = 0; i < 14; i++) particles.push({ x: o.x + o.w / 2, y: GROUND - o.h / 2, vx: (Math.random() - .3) * 300, vy: -Math.random() * 300, life: .7, max: .7, r: Math.random() * 4 + 2, color: o.type === 'cow' ? '#c58a55' : o.type === 'rock' ? '#8a8f8c' : '#7a4f2c' });
        shake();
      }
    }
    for (const it of items) {
      it.x -= move;
      it.t += dt;
      if (it.got) continue;
      const iy = it.y + Math.sin(it.t * 4) * 6;
      if (Math.abs(it.x - PLAYER_X) < 32 && iy > py1 - 20 && iy < py2 + 10) {
        it.got = true;
        const base = it.type === 'sidra' ? 34 : 52;
        const g = base * C.foodMult;
        gap = Math.min(MAX_GAP, gap + g);
        bonus += (it.type === 'sidra' ? 15 : 30) * C.foodMult;
        popup(`${it.type === 'sidra' ? '🍏 Sidra' : '🥩 Cachopo'} +${Math.round(g)}`, it.x, iy - 20, '#f6cf76');
        for (let i = 0; i < 10; i++) particles.push({ x: it.x, y: iy, vx: (Math.random() - .5) * 260, vy: (Math.random() - .5) * 260, life: .6, max: .6, r: 3, color: '#f6cf76' });
      }
    }
    obstacles = obstacles.filter(o => o.x > -160);
    items = items.filter(i => i.x > -60 && !i.got);
    updateFx(dt);

    // HUD
    ui.score.textContent = Math.floor(dist + bonus);
    const pct = Math.max(0, Math.min(1, gap / MAX_GAP));
    ui.meter.style.width = (pct * 100).toFixed(1) + '%';
    if (C.ability) ui.abilityCd.textContent = abilityCd > 0 ? Math.ceil(abilityCd) : '';

    if (gap <= 0) {
      state = 'dying';
      dyingT = 0;
      shake();
      popup('ÑAM', PLAYER_X - 10, player.y - 130, '#ff5a3c');
    }
  }

  function updateFx(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; }
    particles = particles.filter(p => p.life > 0);
    for (const p of popups) { p.y -= 50 * dt; p.t -= dt; }
    popups = popups.filter(p => p.t > 0);
    for (const r of rings) { r.r += 700 * dt; r.life -= dt; }
    rings = rings.filter(r => r.life > 0);
    for (const f of flakes) { f.y += f.s * dt; f.x -= (speed * .15 + 10) * dt; if (f.y > H) f.y = -4; if (f.x < 0) f.x += W; }
  }

  function updateDying(dt) {
    dyingT += dt;
    gap -= 160 * dt;
    updateFx(dt);
    if (dyingT > 1) gameOver();
  }

  /* ---------- Dibujo ---------- */
  function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

  function draw() {
    // Cielo
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#5f86a6');
    sky.addColorStop(.6, '#b9cfd8');
    sky.addColorStop(1, '#e9e2cf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sol de invierno
    ctx.fillStyle = 'rgba(255, 240, 200, .5)';
    const sunX = W * .81, sunY = GROUND - 262;
    ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 248, 225, .9)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();

    // Nubes
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 5; i++) {
      const span = W + 300;
      const cx = ((i * 260 + 80 - bgOff * (.03 + i * .006)) % span + span) % span - 150;
      const cy = 40 + hash(i + 11) * Math.max(60, GROUND - 330);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 60, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, cy - 10, 36, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 28, cy - 4, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Montañas lejanas con nieve
    ridge(bgOff * .08, GROUND - 142, [[.006, 60], [.017, 22], [.041, 8]], '#7d93a3', true);
    ridge(bgOff * .18, GROUND - 97, [[.008, 46], [.023, 18], [.05, 6]], '#4f7564', false);
    ridge(bgOff * .35, GROUND - 57, [[.011, 30], [.031, 12]], '#355f45', false);

    // Pinos
    const sp = 70, off = bgOff * .6;
    const first = Math.floor(off / sp);
    for (let i = first; i < first + W / sp + 2; i++) {
      const x = i * sp - off + hash(i) * 30;
      const h = 60 + hash(i + 7) * 50;
      pine(x, GROUND + 2, h, hash(i + 3) > .5 ? '#1f4a33' : '#24563b');
    }

    // Suelo
    ctx.fillStyle = '#5c8f45';
    ctx.fillRect(0, GROUND, W, 14);
    ctx.fillStyle = '#4a7a37';
    ctx.fillRect(0, GROUND + 14, W, 4);
    ctx.fillStyle = '#6b4b31';
    ctx.fillRect(0, GROUND + 18, W, H - GROUND - 18);
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    const so = bgOff % 60;
    for (let x = -so; x < W; x += 60) { ctx.fillRect(x, GROUND + 30, 26, 4); ctx.fillRect(x + 30, GROUND + 48, 18, 3); }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    const go = bgOff % 37;
    for (let x = -go; x < W; x += 37) { ctx.fillRect(x, GROUND - 1, 8, 3); }

    // Objetos
    for (const it of items) drawItem(it);
    for (const o of obstacles) drawObstacle(o);

    // Oso y jugador
    const bearFront = PLAYER_X - 18 - Math.max(gap, -30) * (PLAYER_X + 12) / MAX_GAP;
    if (state !== 'menu') {
      if (bearFront > -40) drawBear(bearFront, GROUND, (player ? player.phase : 0) * 1.05, gap < 70);
      else drawBearHint();
      drawPlayer();
    }

    // Efectos
    for (const r of rings) {
      ctx.strokeStyle = `rgba(228, 87, 46, ${Math.max(0, r.life)})`;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(PLAYER_X, player.y - 60, r.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, p.t * 2);
      ctx.font = '800 22px Fraunces, Georgia, serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // Nieve
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); }

    // Peligro
    if (state === 'playing' || state === 'dying') {
      const danger = Math.max(0, 1 - gap / 110);
      if (danger > 0) {
        const v = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .65);
        v.addColorStop(0, 'rgba(200,30,20,0)');
        v.addColorStop(1, `rgba(200,30,20,${(.15 + .35 * danger) * (0.75 + 0.25 * Math.sin(time * 12))})`);
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, W, H);
      }
    }
    if (bubble && player) drawBubble();
  }

  function ridge(off, base, waves, color, snow) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    const pts = [];
    for (let x = 0; x <= W + 10; x += 10) {
      let y = base;
      for (const [f, a] of waves) y -= Math.sin((x + off) * f) * a + a;
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (snow) {
      // nieve solo en las cumbres más altas
      const total = waves.reduce((a, w) => a + w[1], 0);
      const line = base - total * 1.3;
      ctx.save();
      ctx.clip();
      const g = ctx.createLinearGradient(0, line - 8, 0, line + 10);
      g.addColorStop(0, 'rgba(255,255,255,.95)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, line + 10);
      ctx.restore();
    }
  }

  function pine(x, y, h, color) {
    ctx.fillStyle = '#3b2a1c';
    ctx.fillRect(x - 3, y - 12, 6, 12);
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      const w = h * (.42 - i * .09), ty = y - 10 - i * h * .26;
      ctx.beginPath();
      ctx.moveTo(x - w, ty);
      ctx.lineTo(x, ty - h * .45);
      ctx.lineTo(x + w, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath();
    ctx.moveTo(x - h * .1, y - 10 - 2 * h * .26 - h * .3);
    ctx.lineTo(x, y - 10 - 2 * h * .26 - h * .45);
    ctx.lineTo(x + h * .1, y - 10 - 2 * h * .26 - h * .3);
    ctx.closePath();
    ctx.fill();
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  }

  function drawObstacle(o) {
    const x = o.x, y = GROUND;
    ctx.save();
    if (o.hit) { ctx.globalAlpha = .45; }
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(x + o.w / 2, y + 3, o.w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (o.type === 'rock') {
      ctx.fillStyle = '#8a8f8c';
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 22); ctx.lineTo(x + 20, y - o.h); ctx.lineTo(x + 36, y - 26); ctx.lineTo(x + o.w, y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a9aeab';
      ctx.beginPath(); ctx.moveTo(x + 8, y - 20); ctx.lineTo(x + 20, y - o.h + 2); ctx.lineTo(x + 24, y - 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x + 14, y - 28); ctx.lineTo(x + 20, y - o.h); ctx.lineTo(x + 28, y - 29); ctx.closePath(); ctx.fill();
    } else if (o.type === 'log') {
      ctx.fillStyle = '#7a4f2c';
      rr(x, y - o.h, o.w, o.h, 12); ctx.fill();
      ctx.fillStyle = '#5e3b1f';
      ctx.fillRect(x + 10, y - o.h + 9, o.w - 26, 3);
      ctx.fillRect(x + 18, y - o.h + 18, o.w - 34, 3);
      ctx.fillStyle = '#d9b07a';
      ctx.beginPath(); ctx.ellipse(x + o.w - 8, y - o.h / 2, 8, o.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a77a48'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x + o.w - 8, y - o.h / 2, 4, 8, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (o.type === 'fence') {
      ctx.fillStyle = '#9c7048';
      ctx.fillRect(x + 2, y - o.h, 8, o.h);
      ctx.fillRect(x + o.w - 10, y - o.h, 8, o.h);
      ctx.fillStyle = '#b5885c';
      ctx.fillRect(x - 4, y - o.h + 10, o.w + 8, 7);
      ctx.fillRect(x - 4, y - o.h + 30, o.w + 8, 7);
    } else if (o.type === 'cow') {
      drawCow(x, y, o);
    }
    ctx.restore();
  }

  function drawCow(x, y, o) {
    const t = (time || 0) * 3 + o.seed * 10;
    // patas
    ctx.fillStyle = '#8a5a34';
    for (const lx of [14, 28, 66, 80]) ctx.fillRect(x + lx, y - 22, 8, 22);
    ctx.fillStyle = '#3a2a1e';
    for (const lx of [14, 28, 66, 80]) ctx.fillRect(x + lx, y - 4, 8, 4);
    // cuerpo (vaca asturiana, color castaño)
    ctx.fillStyle = '#c58a55';
    rr(x + 8, y - 56, 86, 38, 18); ctx.fill();
    ctx.fillStyle = '#d9a774';
    rr(x + 24, y - 30, 50, 10, 6); ctx.fill();
    // cola
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 93, y - 50); ctx.quadraticCurveTo(x + 104, y - 40 + Math.sin(t) * 4, x + 98, y - 26); ctx.stroke();
    // cabeza mirando al jugador (izquierda)
    ctx.fillStyle = '#b97c48';
    rr(x - 8, y - 64, 30, 28, 10); ctx.fill();
    ctx.fillStyle = '#e8c9a2';
    rr(x - 12, y - 48, 22, 14, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1e';
    ctx.beginPath(); ctx.arc(x - 6, y - 41, 1.6, 0, Math.PI * 2); ctx.arc(x + 2, y - 41, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4, y - 56, 2.6, 0, Math.PI * 2); ctx.fill();
    // cuernos
    ctx.strokeStyle = '#f1e6cf'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 4, y - 64); ctx.quadraticCurveTo(x - 2, y - 74, x - 10, y - 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 16, y - 64); ctx.quadraticCurveTo(x + 22, y - 74, x + 28, y - 76); ctx.stroke();
    // cencerro
    ctx.fillStyle = '#d4a93b';
    rr(x + 8, y - 36, 9, 10, 2); ctx.fill();
  }

  function drawItem(it) {
    const y = it.y + Math.sin(it.t * 4) * 6;
    const x = it.x;
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(255,230,150,.6)');
    glow.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    if (it.type === 'sidra') {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(it.t * 2) * .2);
      ctx.fillStyle = '#2f6b3a';
      rr(-9, -10, 18, 30, 5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.quadraticCurveTo(-9, -18, -4, -22); ctx.lineTo(4, -22); ctx.quadraticCurveTo(9, -18, 9, -8); ctx.fill();
      ctx.fillRect(-3.5, -32, 7, 12);
      ctx.fillStyle = '#e9b44c'; ctx.fillRect(-4, -34, 8, 4);
      ctx.fillStyle = '#f4ede1'; ctx.fillRect(-9, 0, 18, 11);
      ctx.fillStyle = '#c4492d'; ctx.fillRect(-6, 4, 12, 3);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-6, -8, 3, 24);
    } else {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(it.t * 2) * .15);
      ctx.fillStyle = '#c98a2b';
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e3a948';
      ctx.beginPath(); ctx.ellipse(-2, -2, 21, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5d86b';
      ctx.beginPath(); ctx.moveTo(10, 8); ctx.quadraticCurveTo(14, 18, 16, 10); ctx.quadraticCurveTo(18, 6, 14, 5); ctx.fill();
      ctx.fillStyle = 'rgba(140,80,20,.6)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.4) * 13, Math.sin(i * 1.7) * 6 - 2, 1.4, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawBear(front, y, phase, angry) {
    const bob = Math.abs(Math.sin(phase * .5)) * 6;
    const cx = front - 72;
    ctx.save();
    ctx.translate(0, -bob);
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(cx, y + 3 + bob, 72, 7, 0, 0, Math.PI * 2); ctx.fill();
    // patas traseras
    const legs = (off, lx, dark) => {
      const a = Math.sin(phase * .5 + off) * .7;
      ctx.save();
      ctx.translate(cx + lx, y - 38);
      ctx.rotate(a);
      ctx.fillStyle = dark ? '#4a2c17' : '#5b371d';
      rr(-11, 0, 22, 42, 9); ctx.fill();
      ctx.fillStyle = '#2b1a0e';
      rr(-12, 34, 25, 9, 4); ctx.fill();
      ctx.restore();
    };
    legs(Math.PI, -44, true);
    legs(0, 34, true);
    // cuerpo
    ctx.fillStyle = '#6b4226';
    ctx.beginPath(); ctx.ellipse(cx, y - 60, 74, 42, -.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d4f2e';
    ctx.beginPath(); ctx.ellipse(cx + 6, y - 74, 52, 20, -.1, 0, Math.PI * 2); ctx.fill();
    // joroba
    ctx.fillStyle = '#6b4226';
    ctx.beginPath(); ctx.ellipse(cx + 22, y - 92, 28, 14, -.3, 0, Math.PI * 2); ctx.fill();
    legs(.4, -30, false);
    legs(Math.PI + .4, 48, false);
    // cabeza
    const hx = front - 20, hy = y - 84;
    ctx.fillStyle = '#6b4226';
    ctx.beginPath(); ctx.arc(hx - 4, hy - 16, 9, 0, Math.PI * 2); ctx.fill(); // oreja
    ctx.fillStyle = '#4a2c17';
    ctx.beginPath(); ctx.arc(hx - 4, hy - 16, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#714628';
    ctx.beginPath(); ctx.arc(hx, hy, 26, 0, Math.PI * 2); ctx.fill();
    // hocico
    ctx.fillStyle = '#b98b61';
    ctx.beginPath(); ctx.ellipse(hx + 22, hy + 6, 16, 12, .1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b120b';
    ctx.beginPath(); ctx.ellipse(hx + 34, hy + 1, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // boca
    if (angry) {
      ctx.fillStyle = '#5a1010';
      ctx.beginPath(); ctx.moveTo(hx + 12, hy + 12); ctx.lineTo(hx + 36, hy + 10); ctx.lineTo(hx + 24, hy + 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(hx + 18, hy + 12); ctx.lineTo(hx + 21, hy + 18); ctx.lineTo(hx + 24, hy + 11); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + 28, hy + 11); ctx.lineTo(hx + 31, hy + 17); ctx.lineTo(hx + 33, hy + 10); ctx.fill();
    } else {
      ctx.strokeStyle = '#1b120b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx + 22, hy + 14); ctx.quadraticCurveTo(hx + 28, hy + 18, hx + 34, hy + 12); ctx.stroke();
    }
    // ojo
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx + 8, hy - 6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(hx + 9.5, hy - 6, 2.8, 0, Math.PI * 2); ctx.fill();
    // ceja enfadada
    ctx.strokeStyle = '#2b1a0e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx + 1, hy - 15); ctx.lineTo(hx + 15, hy - 10); ctx.stroke();
    if (bearStun > 0) {
      ctx.font = '700 18px "Space Grotesk", sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText('😵', hx, hy - 36);
    }
    ctx.restore();
  }

  function drawBearHint() {
    ctx.save();
    ctx.fillStyle = 'rgba(11,31,22,.6)';
    rr(10, GROUND - 120, 74, 34, 17); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀ 🐻', 47, GROUND - 98);
    ctx.restore();
  }

  function drawPlayer() {
    const x = PLAYER_X, y = player.y;
    const air = !player.onGround;
    const ph = player.phase * .5;
    const swing = air ? .9 : Math.sin(ph) * .9;
    if (invul > 0 && Math.floor(invul * 14) % 2 === 0) return;
    ctx.save();
    if (player.stumble > 0) { ctx.translate(x, y); ctx.rotate(-.25); ctx.translate(-x, -y); }
    const bob = air ? 0 : Math.abs(Math.sin(ph)) * 3;
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    const sh = Math.max(.3, 1 - (GROUND - y) / 200);
    ctx.beginPath(); ctx.ellipse(x, GROUND + 3, 18 * sh, 4 * sh, 0, 0, Math.PI * 2); ctx.fill();

    const hipY = y - 30 - bob;
    const shoulderY = y - 60 - bob;
    const limb = (ox, oy, ang, len, color, w) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
      ctx.restore();
    };
    // piernas
    limb(x - 2, hipY, air ? -.9 : swing, 30, shade(C.pants, -20), 9);
    limb(x + 2, hipY, air ? .5 : -swing, 30, C.pants, 9);
    // brazo trasero
    limb(x - 2, shoulderY + 4, air ? -2.4 : -swing * 1.1, 24, shade(C.shirt, -30), 7);
    // torso
    ctx.fillStyle = C.shirt;
    rr(x - 12, shoulderY - 2, 24, 36, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    rr(x - 12, shoulderY - 2, 8, 36, 6); ctx.fill();
    // brazo delantero (Oscar con el móvil)
    if (C.phone && phoneLeft > 0) {
      limb(x + 4, shoulderY + 4, -2.6, 22, C.shirt, 7);
      ctx.fillStyle = '#111';
      rr(x + 10, shoulderY - 26, 8, 14, 2); ctx.fill();
      ctx.fillStyle = '#6cf';
      ctx.fillRect(x + 11.5, shoulderY - 24, 5, 9);
    } else {
      limb(x + 4, shoulderY + 4, air ? -2.2 : swing * 1.1, 24, C.shirt, 7);
    }
    // cabeza: cara real recortada
    const hr = 25, hx = x + 2, hy = shoulderY - hr + 2;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(hx, hy, hr + 3, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
    const img = faces[charId];
    if (img.complete && img.naturalWidth) ctx.drawImage(img, hx - hr, hy - hr, hr * 2, hr * 2);
    else { ctx.fillStyle = C.skin; ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = C.shirt; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx, hy, hr + 1.5, 0, Math.PI * 2); ctx.stroke();
    // sudor si el oso está cerca
    if (gap < 90) {
      ctx.fillStyle = '#8fd3ff';
      const s = (time * 3) % 1;
      ctx.beginPath(); ctx.arc(hx - hr - 4, hy - 6 + s * 14, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBubble() {
    const x = PLAYER_X + 30, y = player.y - 128;
    ctx.save();
    ctx.font = `${bubble.loud ? '900 17px' : '700 15px'} "Space Grotesk", sans-serif`;
    const w = Math.min(320, ctx.measureText(bubble.text).width + 26), h = 34;
    const bx = Math.min(W - w - 10, x - 20);
    ctx.fillStyle = bubble.loud ? '#e4572e' : '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2;
    rr(bx, y - h, w, h, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x - 18, y + 12); ctx.lineTo(x + 6, y - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = bubble.loud ? '#fff' : '#15201a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bubble.text, bx + w / 2, y - h / 2 + 1);
    ctx.restore();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
  }

  // Escena inicial detrás del menú
  reset();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
})();
