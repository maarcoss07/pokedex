(() => {
  'use strict';
  const C = INTRO_CONFIG;
  const K = { done: 'pokedex_intro_done', name: 'pokedex_trainer_name', skin: 'pokedex_trainer_skin' };
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
  };
  const layer = document.getElementById('intro-layer');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const url = (tpl, id) => tpl.replace('{id}', id);
  const S = { name: 'Entrenador', skin: C.skins[0].id, running: false };
  let q, D;

  /* ---------- Audio ---------- */
  let ctx;
  function blip(f = 880, d = 0.04) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.03, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.01);
    } catch {}
  }
  const cry = (id) => { try { const a = new Audio(url(C.sprite.cry, id)); a.volume = 0.6; a.play().catch(() => {}); } catch {} };

  /* ---------- Sprites pixel-art SVG por defecto ---------- */
  const TRAINER = ['....hhhh....','...hhhhhh...','..hhhhhhhh..','..hhssssshh.','..hskssksh..','...ssssss...','....ssss....','..aaaaaaaa..','.aaaaaaaaaa.','.saaaaaaaas.','.saaaaaaaas.','..aaaaaaaa..','..pppppppp..','..ppp..ppp..','..ppp..ppp..','..kkk..kkk..'];
  const OAK = ['...gggggg...','..gggggggg..','..ggsssssg..','..gskssksg..','...ssssss...','....ssss....','..wwwwwwww..','.wwwwwwwwww.','.swwwwwwwws.','.swwwwwwwws.','.wwwwwwwwww.','..wwwwwwww..','..wwwwwwww..','..bbb..bbb..','..bbb..bbb..','..kkk..kkk..'];
  const OAK_PAL = { g: '#b0b0b8', s: '#f2c9a0', k: '#1a1a1a', w: '#f4f6fa', b: '#7a5a3a' };
  const GIFT = ['...kk..kk...','..kyykkyyk..','..koykkyok..','.kkkkkkkkkk.','.krrryyrrrk.','.kdddyydddk.','.kkkkkkkkkk.','..krryyrrk..','..krryyrrk..','..kddyyddk..','..kddyyddk..','..kkkkkkkk..'];
  const GIFT_PAL = { k: '#2b1b17', r: '#e53935', d: '#b71c1c', y: '#ffd54f', o: '#f57f17' };
  const PAL = {
    red:   { h: '#2b2b2b', a: '#d62828', s: '#f2c9a0', p: '#2f4a8a' },
    blue:  { h: '#6b3f1d', a: '#1d7fe0', s: '#f2c9a0', p: '#3b3b4f' },
    green: { h: '#e8c23a', a: '#2e9e4f', s: '#d9a77a', p: '#5a4630' }
  };
  function pix(grid, pal) {
    let r = '';
    grid.forEach((row, y) => [...row].forEach((c, x) => { if (pal[c]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[c]}"/>`; }));
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid[0].length} ${grid.length}" shape-rendering="crispEdges">${r}</svg>`);
  }
  const skinSrc = (s) => s.image || pix(TRAINER, { k: '#1a1a1a', ...(PAL[s.id] || PAL.red) });
  const oakSrc = () => C.oakImage || pix(OAK, OAK_PAL);
  function loadSprite(img, id) {
    return new Promise((res) => {
      img.removeAttribute('src');
      img.onload = () => res();
      img.onerror = () => {
        img.onerror = () => res();
        img.src = url(C.sprite.png, id);
      };
      img.src = url(C.sprite.gif, id);
    });
  }
  const show = (el) => el.classList.remove('i-hide');
  const hide = (el) => el.classList.add('i-hide');

  /* ---------- Motor de diálogo ---------- */
  function say(raw, wait = true) {
    const text = raw.split('{name}').join(S.name);
    return new Promise((res) => {
      let i = 0;
      const finish = () => {
        clearTimeout(D.t); D.typing = false; q.txt.textContent = text;
        if (!wait) return res();
        q.arrow.hidden = false;
        D.next = () => { D.next = null; q.arrow.hidden = true; res(); };
      };
      const tick = () => {
        if (!D.typing) return;
        q.txt.textContent = text.slice(0, ++i);
        if (i % 2 === 0 && text[i - 1] !== ' ') blip();
        i >= text.length ? finish() : (D.t = setTimeout(tick, 28));
      };
      D.typing = true; D.finish = finish; D.next = null; q.arrow.hidden = true; q.txt.textContent = '';
      tick();
    });
  }

  /* ---------- Paneles de interacción ---------- */
  function panel(cls = '') {
    const p = document.createElement('div'); p.className = 'i-panel ' + cls; q.ui.appendChild(p); return p;
  }
  function setTrainer(id) {
    q.trainer.src = skinSrc(C.skins.find((s) => s.id === id) || C.skins[0]); show(q.trainer);
  }
  const pickSkin = () => new Promise((res) => {
    let sel = C.skins.some((s) => s.id === S.skin) ? S.skin : C.skins[0].id;
    const p = panel();
    p.innerHTML = '<div class="i-skins">' + C.skins.map((s) =>
      `<button class="i-skin" data-id="${s.id}"><img src="${skinSrc(s)}" alt=""><span>${s.label}</span></button>`).join('') +
      '</div><button class="i-btn" data-ok>Aceptar</button>';
    const mark = () => { p.querySelectorAll('.i-skin').forEach((b) => b.classList.toggle('is-sel', b.dataset.id === sel)); setTrainer(sel); };
    p.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; blip(660);
      if (b.dataset.id) { sel = b.dataset.id; mark(); } else { p.remove(); res(sel); }
    };
    mark();
  });
  const askName = () => new Promise((res) => {
    const p = panel();
    p.innerHTML = '<input class="i-input" maxlength="10" placeholder="NOMBRE" autocomplete="off" spellcheck="false"><button class="i-btn">Aceptar</button>';
    const inp = p.querySelector('input');
    inp.value = store.get(K.name) || '';
    const ok = () => { blip(660); p.remove(); res(inp.value.trim() || 'Entrenador'); };
    p.querySelector('button').onclick = ok;
    inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
    setTimeout(() => inp.focus(), 60);
  });
  const choose = (opts) => new Promise((res) => {
    const p = panel('i-row');
    p.innerHTML = opts.map((o, i) => `<button class="i-btn" data-i="${i}">${o}</button>`).join('');
    p.onclick = (e) => { const b = e.target.closest('button'); if (b) { blip(660); p.remove(); res(+b.dataset.i); } };
  });
  const pickStarter = (list) => new Promise((res) => {
    const p = panel();
    p.innerHTML = '<div class="i-starters">' + list.map((s) =>
      `<button class="i-starter-btn" data-id="${s.id}"><img src="${url(C.sprite.png, s.id)}" alt=""><span>${s.name}</span></button>`
    ).join('') + '</div>';
    p.onclick = (e) => {
      const b = e.target.closest('button');
      if (b) { blip(660); p.remove(); res(list.find((s) => s.id === +b.dataset.id)); }
    };
  });

  /* ---------- Efectos ---------- */
  async function flash() {
    q.flash.classList.remove('is-on'); void q.flash.offsetWidth; q.flash.classList.add('is-on'); await sleep(220);
  }
  function burst() {
    const s = document.createElement('i'); s.className = 'i-part';
    s.textContent = ['♥', '★', '✦', '♥'][Math.random() * 4 | 0];
    s.style.cssText = `left:${40 + Math.random() * 22}%;color:${['#ff5a7a', '#ffd84a', '#ff8fb0'][Math.random() * 3 | 0]};--dx:${Math.random() * 70 - 35 | 0}px`;
    q.stage.appendChild(s); setTimeout(() => s.remove(), 1300);
  }
  function snow() {
    q.snow.innerHTML = Array.from({ length: 36 }, () =>
      `<i style="left:${Math.random() * 100}%;--s:${3 + Math.random() * 5 | 0}px;--d:${5 + Math.random() * 5}s;--w:-${Math.random() * 8}s;--x:${Math.random() * 60 - 30 | 0}px"></i>`).join('');
  }

  /* ---------- Escenas ---------- */
  async function inspect(st) {
    const ready = loadSprite(q.poke, st.id);
    show(q.ball); q.ball.classList.add('is-open');
    await sleep(550);
    await Promise.race([ready, sleep(2000)]);
    await flash();
    q.ball.classList.remove('is-open'); hide(q.ball);
    show(q.poke); q.poke.classList.add('is-pop'); cry(st.id);
    await sleep(450);
    [q.trainer, q.poke].forEach((e) => e.classList.add('is-near', 'is-hop'));
    const t = setInterval(burst, 170);
    await say(`¡Es ${st.name}, el Pokémon de tipo ${st.type}!`);
    await say(st.description);
    clearInterval(t);
    [q.trainer, q.poke].forEach((e) => e.classList.remove('is-near', 'is-hop'));
    await sleep(350); await flash();
    q.poke.classList.remove('is-pop'); hide(q.poke);
    q.poke.removeAttribute('src');
  }
  function pause(st) {
    return new Promise((res) => {
      const p = q.pause; p.style.setProperty('--c', st.color);
      p.innerHTML = '<img alt=""><p></p><button class="i-btn">¡Estoy listo!</button>';
      loadSprite(p.querySelector('img'), st.id);
      p.querySelector('p').textContent = `¡Has elegido a ${st.name}! Ahora abre su Pokéball física y descubre tu sobre. Pulsa el botón cuando estés listo para continuar.`;
      show(p);
      p.querySelector('button').onclick = () => { blip(660); hide(p); res(); };
    });
  }

  /* ---------- Guion ---------- */
  async function run() {
    const st = C.starters;
    // A · Bienvenida y skin
    q.oak.src = oakSrc(); show(q.oak);
    await sleep(500);
    await say('¡Hola! ¡Bienvenido al mundo de los Pokémon!');
    await say('Me llamo Oak, pero todos me llaman el Profesor Pokémon.');
    await say('Este mundo está habitado por unas criaturas llamadas Pokémon, nuestras compañeras de aventuras.');
    await say('Antes de empezar, dime... ¿qué aspecto tienes?', false);
    S.skin = await pickSkin();
    // B · Nombre
    await say('¡Qué buen aspecto! Y ahora dime, ¿cómo te llamas?', false);
    S.name = await askName();
    await say('¡Así que te llamas {name}!');
    await say('¡Hoy comienza tu aventura como Entrenador Pokémon, {name}!');
    // C · Presentación cinemática de iniciales
    await say('Sobre esa mesa hay tres Pokéballs. ¡Deja que te presente a los tres iniciales!');
    for (const s of st) {
      await inspect(s);
    }
    // D · Elección y pausa
    let pick;
    while (!pick) {
      await say('Ahora elige al Pokémon que quieras como compañero.', false);
      const c = await pickStarter(st);
      await say(`¿Quieres elegir a ${c.name}?`, false);
      if ((await choose(['Sí', 'No'])) === 0) pick = c;
    }
    await say('¡Excelente elección, {name}!');
    await pause(pick);
    // E · Evento navideño
    snow();
    loadSprite(q.deliImg, C.delibirdId); show(q.deli); q.deli.classList.add('is-pop'); cry(C.delibirdId);
    q.oak.classList.add('is-jump');
    await say('¡¿Eh?! ¡¿Un Delibird?! ¡Qué sorpresa!');
    q.oak.classList.remove('is-jump');
    await say('Trae un regalo... ¡Claro! ¡Es Navidad y hay Amigo Invisible!');
    await say('Delibird trae un permiso especial: ¡{name} puede quedarse también los otros dos iniciales!');
    await say('Abre las otras dos Pokéballs físicas y pulsa el botón cuando hayas terminado.', false);
    await choose(['¡Ya las abrí!']);
    await say('¡Gracias, Delibird! ¡Felices fiestas!');
    await flash(); hide(q.deli);
    // F · Pokédex
    await say('Y ahora, {name}, tengo algo más para ti.');
    show(q.dex); q.dex.classList.add('is-give'); blip(1200, 0.12);
    await say('¡Es una Pokédex! Con ella podrás registrar tus cartas especiales y a todos los Pokémon que encuentres.');
    await say('Tu aventura te espera. ¡Buena suerte, {name}!');
    await finish();
  }

  async function finish() {
    store.set(K.done, '1'); store.set(K.name, S.name); store.set(K.skin, S.skin);
    layer.classList.add('is-leaving');
    await sleep(950);
    layer.hidden = true; layer.innerHTML = ''; layer.classList.remove('is-leaving'); S.running = false;
  }

  const TEMPLATE = `
    <div class="i-bg"></div>
    <div class="i-stage">
      <img class="i-oak i-hide" alt=""><img class="i-trainer i-hide" alt=""><img class="i-poke i-hide" alt="">
      <img class="i-center-ball i-hide" src="assets/pokeball.png" alt="">
      <div class="i-deli i-hide"><img class="i-deli-spr" alt=""><img class="i-gift" alt=""></div>
      <div class="i-dex i-hide"></div>
    </div>
    <div class="i-ui"></div>
    <div class="i-dialog"><p></p><b class="i-arrow" hidden>▼</b></div>
    <div class="i-snow"></div><div class="i-flash"></div><div class="i-pause i-hide"></div>`;

  function start() {
    if (S.running) return; S.running = true;
    blip(30, 0.01); // desbloquea el audio dentro del toque de EMPEZAR (inaudible)
    S.name = store.get(K.name) || 'Entrenador'; S.skin = store.get(K.skin) || C.skins[0].id;
    layer.innerHTML = TEMPLATE; layer.classList.remove('is-leaving'); layer.hidden = false;
    const $ = (s) => layer.querySelector(s);
    q = { stage: $('.i-stage'), oak: $('.i-oak'), trainer: $('.i-trainer'), poke: $('.i-poke'), ball: $('.i-center-ball'),
      deli: $('.i-deli'), deliImg: $('.i-deli-spr'), dex: $('.i-dex'), ui: $('.i-ui'), dialog: $('.i-dialog'), txt: $('.i-dialog p'),
      arrow: $('.i-arrow'), snow: $('.i-snow'), flash: $('.i-flash'), pause: $('.i-pause') };
    $('.i-gift').src = pix(GIFT, GIFT_PAL);
    D = {};
    q.dialog.onclick = () => { if (D.typing) D.finish(); else if (D.next) D.next(); };
    run().catch((err) => { console.error(err); finish(); });
  }

  window.Intro = { start, isDone: () => store.get(K.done) === '1' };
})();