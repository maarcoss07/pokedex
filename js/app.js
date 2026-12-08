(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const el = {
    device: $('#device'), lid: $('#lid'), lens: $('#lens'), leds: [...document.querySelectorAll('#leds .led')],
    inner: $('#inner'), flash: $('#flash'), counter: $('#counter'), grid: $('#grid'), empty: $('#empty'),
    tabs: [...document.querySelectorAll('.tab')], btnClose: $('#btnClose'), btnScan: $('#btnScan'), btnIntro: $('#btnIntro'), toast: $('#toast')
  };
  const state = { phase: 'closed', tab: 'all', q: '', gen: 0, all: [], view: [] };
  Object.assign(el, { search: $('#search'), gen: $('#gen'), trainer: $('#trainer'), modal: $('#modal'), sheet: $('#sheet'),
    quick: $('#quick'), quickInput: $('#quickInput'), reveal: $('#reveal') });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const KEY_LS = 'pokedex_ai_key';
  {
    const k = new URLSearchParams(location.search).get('k');
    if (k) { try { localStorage.setItem(KEY_LS, k.trim()); } catch {} history.replaceState({}, '', location.pathname); }
  }

  /* ---------- Audio (Web Audio API) ---------- */
  let ctx;
  function beep(freq, start, dur, type = 'square', vol = 0.08, slideTo) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + start, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    boot() { [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.09, 0.12)); beep(1568, 0.4, 0.35, 'square', 0.07, 2093); },
    close() { beep(880, 0, 0.1); beep(440, 0.1, 0.2, 'square', 0.07, 220); },
    tab() { beep(1200, 0, 0.05, 'square', 0.05); },
    error() { beep(220, 0, 0.18, 'sawtooth', 0.06); },
    register() { [784, 988, 1175, 1568].forEach((f, i) => beep(f, i * 0.12, 0.18)); beep(2093, 0.55, 0.4, 'square', 0.07, 2637); }
  };

  /* ---------- Toast ---------- */
  let toastTimer;
  function showToast(msg, ms = 2200) {
    el.toast.textContent = msg; el.toast.classList.add('is-show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('is-show'), ms);
  }

  /* ---------- Apertura / cierre ---------- */
  const setPhase = (p) => { state.phase = p; el.device.dataset.state = p; el.inner.setAttribute('aria-hidden', p !== 'open'); };
  const setLeds = (on) => el.leds.forEach((l, i) => l.classList.toggle('is-on', on[i]));

  async function openDex() {
    if (state.phase !== 'closed') return;
    setPhase('powering'); updateHud();
    sfx.boot();
    el.lens.classList.add('is-pulsing');
    for (const pat of [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[0,1,1],[1,1,1]]) { setLeds(pat); await wait(95); }
    setLeds([1,1,1]); await wait(150);
    setPhase('opening');
    await wait(550);
    el.flash.classList.remove('is-on'); void el.flash.offsetWidth; el.flash.classList.add('is-on');
    await wait(600);
    el.lens.classList.remove('is-pulsing'); setLeds([0,0,0]);
    setPhase('open');
  }

  async function closeDex() {
    if (state.phase !== 'open') return;
    sfx.close(); setPhase('closing');
    el.device.classList.add('is-closing');
    await wait(50);
    setPhase('closed'); el.device.classList.remove('is-closing');
  }

  /* ---------- Datos / utilidades ---------- */
  const LS = { list: 'pokedex_list_v1', caught: 'pokedex_caught', cards: 'pokedex_cards_v2' };
  try { localStorage.removeItem('pokedex_cards_v1'); } catch {}
  const GEN = [0, 151, 251, 386, 493, 649, 721, 809, 905, 1025];
  const SPRITE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const TYPES_ES = { normal: 'Normal', fire: 'Fuego', water: 'Agua', electric: 'Eléctrico', grass: 'Planta', ice: 'Hielo', fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico', bug: 'Bicho', rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', steel: 'Acero', fairy: 'Hada' };
  const pad = (n) => String(n).padStart(4, '0');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cap = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const ls = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const jget = (k, d) => { try { return JSON.parse(ls(k)) ?? d; } catch { return d; } };
  const fj = (u, ms = 8000) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    return fetch(u, { signal: c.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(t));
  };
  const caught = new Set(jget(LS.caught, []));
  const saveCaught = () => { try { localStorage.setItem(LS.caught, JSON.stringify([...caught])); } catch {} };
  const byId = (id) => state.all.find((p) => p.id === id);

  async function init() {
    render();
    try {
      let names = jget(LS.list, null);
      if (!Array.isArray(names) || names.length !== 1025) {
        names = (await fj('https://pokeapi.co/api/v2/pokemon?limit=1025', 15000)).results.map((p) => p.name);
        try { localStorage.setItem(LS.list, JSON.stringify(names)); } catch {}
      }
      state.all = names.map((n, i) => ({ id: i + 1, name: cap(n), sprite: `${SPRITE}${i + 1}.png` }));
      Object.entries(CUSTOM_CARDS).forEach(([k, c]) => { if (+k > 1025) state.all.push({ id: +k, name: c.name || c.title || 'Especial', sprite: c.image }); });
    } catch {
      el.empty.hidden = false; el.empty.innerHTML = '<strong>Sin conexión</strong><span>No se pudo cargar la lista. Recarga la página.</span>'; return;
    }
    render();
  }

  /* ---------- Render (filtrado + lotes) ---------- */
  function updateHud() {
    el.counter.textContent = `${[...caught].filter((i) => i <= 1025).length} / 1025`;
    el.trainer.textContent = ls('pokedex_trainer_name') || 'Entrenador';
  }
  function applyFilter() {
    const q = state.q.trim().toLowerCase().replace('#', ''), g = state.gen;
    state.view = state.all.filter((p) =>
      (!g || (p.id > GEN[g - 1] && p.id <= GEN[g])) &&
      (state.tab === 'all' || (state.tab === 'caught' ? caught.has(p.id) : CUSTOM_CARDS[p.id])) &&
      (!q || p.name.toLowerCase().includes(q) || pad(p.id).includes(q)));
  }
  function cardHTML(p) {
    const on = caught.has(p.id);
    return `<button class="card ${on ? 'is-unlocked' : 'is-locked'}" data-id="${p.id}" aria-label="${on ? esc(p.name) : 'Sin registrar'}">
      ${CUSTOM_CARDS[p.id] ? '<span class="card__star">★</span>' : ''}<span class="card__num">#${pad(p.id)}</span>
      <span class="card__art"><img src="${esc(p.sprite)}" alt="" loading="lazy" decoding="async"></span>
      <span class="card__name">${on ? esc(p.name) : '???'}</span></button>`;
  }
  const BATCH = 60; let shown = 0;
  function renderMore() {
    if (shown >= state.view.length) return;
    el.grid.insertAdjacentHTML('beforeend', state.view.slice(shown, shown + BATCH).map(cardHTML).join('')); shown += BATCH;
  }
  function render() {
    applyFilter(); updateHud();
    el.grid.innerHTML = ''; shown = 0;
    const none = !state.view.length;
    el.grid.hidden = none; el.empty.hidden = !none;
    if (none) el.empty.innerHTML = state.all.length ? '<strong>Sin resultados</strong><span>Prueba otro filtro o búsqueda.</span>' : '<strong>Cargando Pokédex…</strong><span>Un momento.</span>';
    renderMore();
  }
  new IntersectionObserver((e) => { if (e[0].isIntersecting) renderMore(); }, { root: el.grid.parentElement, rootMargin: '600px' }).observe($('#sentinel'));

  /* ---------- Ficha ---------- */
  const infoCache = {};
  async function getInfo(id) {
    if (infoCache[id]) return infoCache[id];
    const [sp, pk] = await Promise.all([fj(`https://pokeapi.co/api/v2/pokemon-species/${id}`), fj(`https://pokeapi.co/api/v2/pokemon/${id}`)]);
    const ft = sp.flavor_text_entries.filter((x) => x.language.name === 'es').pop(), nm = sp.names.find((x) => x.language.name === 'es');
    return (infoCache[id] = {
      name: nm && nm.name,
      desc: ft ? ft.flavor_text.replace(/[\n\f]/g, ' ') : 'Sin descripción en español.',
      types: pk.types.map((t) => TYPES_ES[t.type.name] || t.type.name)
    });
  }
  function playCry(id) {
    try { const a = new Audio(INTRO_CONFIG.sprite.cry.replace('{id}', id)); a.volume = 0.6; a.play().catch(() => showToast('Grito no disponible')); } catch {}
  }
  function tilt(n) {
    const set = (k, v) => n.style.setProperty(k, v);
    n.addEventListener('pointermove', (e) => {
      const r = n.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      set('--rx', (0.5 - y) * 22 + 'deg'); set('--ry', (x - 0.5) * 22 + 'deg'); set('--mx', x * 100 + '%'); set('--my', y * 100 + '%');
    });
    n.addEventListener('pointerleave', () => { set('--rx', '0deg'); set('--ry', '0deg'); });
  }
  const cardCache = {}, listCache = {};
  const normNum = (s) => String(s == null ? '' : s).toUpperCase().replace(/\s+/g, '').replace(/^([A-Z]*)0+(?=\d)/, '$1');
  const savedCard = (id) => (jget(LS.cards, {})[id] || {}).image || '';
  function saveCard(id, rec) {
    const s = jget(LS.cards, {}); s[id] = rec;
    try { localStorage.setItem(LS.cards, JSON.stringify(s)); } catch {}
  }
  const words = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const nameOk = (card, id) => {
    const p = byId(id); if (!p || !card.name) return true;
    const w = words(p.name), t = words(card.name);
    return w.every((x) => t.includes(x)) || (w.length > 1 && w[0].length >= 4 && t.includes(w[0]));
  };
  function tcgList(lang, id) {
    const k = lang + id;
    const get = (q) => fj(`https://api.tcgdex.net/v2/${lang}/cards?dexId=${q}`, 10000)
      .then((l) => (Array.isArray(l) ? l.filter((x) => x.image && nameOk(x, id)) : []));
    return (listCache[k] = listCache[k] || get('eq:' + id)
      .catch(() => [])
      .then((l) => (l.length ? l : get(id)))
      .catch((e) => { delete listCache[k]; throw e; }));
  }
  async function findCard(id, hint) {
    const want = hint && hint.cardNum ? normNum(hint.cardNum) : '';
    if (!want) { const sv = savedCard(id); if (sv) return (cardCache[id] = sv); if (id in cardCache) return cardCache[id]; }
    let failed = false, last = '';
    for (const lang of ['es', 'en']) {
      try {
        const list = await tcgList(lang, id);
        if (want) {
          const m = list.filter((x) => normNum(x.localId) === want).pop();
          if (m) { saveCard(id, { cardNum: String(hint.cardNum), setTotal: hint.setTotal || null, image: m.image }); return (cardCache[id] = m.image); }
        } else if (list.length) return (cardCache[id] = list[list.length - 1].image);
        if (!last && list.length) last = list[list.length - 1].image;
      } catch { failed = true; }
    }
    const res = savedCard(id) || last;
    if (res) return (cardCache[id] = res);
    if (!failed) cardCache[id] = '';
    return '';
  }
  async function loadCard(id, box) {
    if (id > 1025) return box.remove();
    const live = () => el.sheet.dataset.id == id && box.isConnected;
    const none = () => { if (live()) box.innerHTML = '<div class="tcg__ph">Carta oficial no disponible.</div>'; };
    try {
      const base = await findCard(id);
      if (!live()) return;
      if (!base) return none();
      const w = document.createElement('div'), im = new Image();
      w.className = 'tilt'; im.alt = 'Carta oficial'; im.decoding = 'async';
      im.onload = () => { if (!live()) return; w.appendChild(im); box.innerHTML = ''; box.appendChild(w); tilt(w); };
      im.onerror = () => { if (!im.dataset.png) { im.dataset.png = 1; im.src = `${base}/high.png`; } else none(); };
      im.src = `${base}/high.webp`;
    } catch { none(); }
  }
  function openDetail(id) {
    const p = byId(id), cu = CUSTOM_CARDS[id], q = (s) => el.sheet.querySelector(s);
    el.sheet.dataset.id = id;
    el.sheet.innerHTML = `<div class="sheet__top"><img class="sheet__sprite" src="${esc(p.sprite)}" alt=""><div><h2>#${pad(id)} ${esc(p.name)}</h2><div class="types" id="dTypes"></div></div></div>
      <p class="sheet__desc" id="dDesc">Cargando datos…</p>
      ${id <= 1025 ? '<button class="btn-go" id="dCry">🔊 Escuchar grito</button>' : ''}
      ${cu
        ? `<div class="custom"><b>★ ${esc(cu.title || 'Carta especial')}</b>${cu.image ? `<div style="perspective:800px;text-align:center;margin:10px 0"><div class="tilt tilt--custom"><img src="${esc(cu.image)}" alt="" style="margin:0" onerror="this.closest('.tilt').parentNode.remove()"></div></div>` : ''}<p>${esc(cu.note || '')}</p></div>`
        : '<div class="tcg" id="dTcg"><div class="tcg__ph">Buscando carta oficial…</div></div>'}`;
    el.modal.hidden = false; el.modal.querySelector('.sheet').scrollTop = 0;
    if (q('#dCry')) q('#dCry').onclick = () => playCry(id);
    const ct = q('.tilt--custom'); if (ct) tilt(ct);
    if (id <= 1025) getInfo(id).then((i) => {
      if (el.sheet.dataset.id != id) return;
      if (i.name) q('h2').textContent = `#${pad(id)} ${i.name}`;
      q('#dDesc').textContent = i.desc;
      q('#dTypes').innerHTML = i.types.map((t) => `<span class="type">${esc(t)}</span>`).join('');
    }).catch(() => { if (el.sheet.dataset.id == id) q('#dDesc').textContent = 'No se pudieron cargar los datos.'; });
    else q('#dDesc').textContent = cu && cu.note ? cu.note : 'Carta especial.';
    if (!cu) loadCard(id, q('#dTcg'));
  }

  /* ---------- Registro (modo prueba) ---------- */
  function speak(text) {
    try {
      const s = window.speechSynthesis; if (!s) return;
      const vs = s.getVoices(), v = vs.find((x) => x.lang.toLowerCase().startsWith('es'));
      if (vs.length && !v) return;
      const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; u.pitch = 1.1; if (v) u.voice = v;
      s.cancel(); s.speak(u);
    } catch {}
  }
  function quickRegister() {
    const v = el.quickInput.value.trim().toLowerCase().replace('#', ''); if (!v) return;
    const p = /^\d+$/.test(v) ? byId(+v) : state.all.find((x) => x.name.toLowerCase() === v) || state.all.find((x) => x.name.toLowerCase().startsWith(v));
    if (!p) { sfx.error(); return showToast('Pokémon no encontrado'); }
    if (caught.has(p.id)) { sfx.error(); return showToast('Ya está registrado'); }
    el.quick.hidden = true; el.quickInput.value = ''; register(p);
  }
  async function register(p) {
    caught.add(p.id); saveCaught();
    const info = getInfo(p.id).catch(() => null), r = el.reveal;
    const artUrl = `${SPRITE}other/official-artwork/${p.id}.png`;
    const src = p.id > 1025 ? p.sprite : await new Promise((res) => {
      const im = new Image();
      const done = (u) => { clearTimeout(t); res(u); };
      const t = setTimeout(() => done(p.sprite), 3000);
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).then(() => done(artUrl), () => done(artUrl));
      im.onerror = () => done(p.sprite);
      im.src = artUrl;
    });
    r.innerHTML = `<div class="rv__rays"></div><div class="rv__stage"><img class="rv__img" src="${esc(src)}" alt=""></div><h2 class="rv__title"></h2><p class="rv__hint">Toca para continuar</p><div class="rv__flash"></div>`;
    r.hidden = false; r.onclick = null; sfx.register();
    await wait(1500); r.querySelector('.rv__flash').classList.add('is-on');
    await wait(600);
    const i = await info, name = (i && i.name) || p.name, t = r.querySelector('.rv__title');
    t.textContent = `¡${name} registrado!`; t.classList.add('is-in');
    if (p.id <= 1025) playCry(p.id);
    await wait(900); speak(`¡${name} registrado en la Pokédex!`);
    r.querySelector('.rv__hint').classList.add('is-in');
    r.onclick = () => { r.hidden = true; r.onclick = null; try { window.speechSynthesis.cancel(); } catch {} render(); };
  }

  function setTab(tab) {
    if (tab === state.tab) return;
    state.tab = tab; sfx.tab();
    el.tabs.forEach((t) => { const on = t.dataset.tab === tab; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', on); });
    el.grid.parentElement.scrollTop = 0;
    render();
  }

  /* ---------- Escáner (cámara + Gemini) ---------- */
  const sc = { root: $('#scanner'), video: $('#cam'), cv: $('#cv'), msg: $('#scanMsg') };
  let stream = null, busy = false, camId = 0;
  const getKey = () => ls(KEY_LS);
  const setMsg = (t) => { sc.msg.textContent = t || ''; };
  const setBusy = (b, m) => { busy = b; sc.root.classList.toggle('is-busy', b); if (m !== undefined) setMsg(m); };
  const primeSpeech = () => { try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {} };
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

  function stopCam() {
    camId++;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; sc.video.srcObject = null;
  }
  function closeScanner() { stopCam(); setBusy(false, ''); sc.root.hidden = true; }
  async function startCam() {
    stopCam(); const my = ++camId; setMsg('Iniciando cámara…');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw 0;
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (my !== camId) return s.getTracks().forEach((t) => t.stop());
      stream = s; sc.video.srcObject = s; await sc.video.play().catch(() => {});
      setMsg('Encuadra la carta y pulsa Capturar');
    } catch { if (my === camId) setMsg('Cámara no disponible. Usa "Subir foto" o "Manual".'); }
  }
  function openScanner() { sc.root.hidden = false; setBusy(false, ''); startCam(); }

  const PROMPT = 'Identify the official Pokémon TCG card in this photo. Reply ONLY with JSON: {"found":boolean,"id":number|null,"name":string|null,"cardNum":string|null,"setTotal":number|null}. "id" is the National Pokédex number (1-1025) of the Pokémon on the card. "name" is the base species name in English, without any prefix or suffix such as EX, GX, V, VMAX, VSTAR, ex, Mega or Radiant. "cardNum" is the collector number printed in the bottom corner, only the part before the slash (e.g. "028" from 028/128, or "SV049", "TG05"), or null if it is not clearly legible. "setTotal" is the number after the slash (e.g. 128), or null. If no Pokémon card is visible or it cannot be identified, reply {"found":false,"id":null,"name":null,"cardNum":null,"setTotal":null}.';
  const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  const MODEL_LS = 'pokedex_ai_model';
  const G = 'https://generativelanguage.googleapis.com/v1beta/models';
  async function gcall(model, b64, signal) {
    const cfg = { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 1024 };
    const r = await fetch(`${G}/${model}:generateContent?key=${encodeURIComponent(getKey())}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }],
        generationConfig: cfg
      })
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      console.error('Gemini error:', model, r.status, err);
      const e = new Error((err.error && err.error.message) || 'sin detalle'); e.status = r.status; throw e;
    }
    const j = await r.json();
    const txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || '').join('').replace(/```json|```/g, '').trim();
    if (!txt) throw new Error((j.promptFeedback && j.promptFeedback.blockReason) || 'Respuesta vacía de la IA');
    try { return JSON.parse(txt); } catch { throw new Error('Respuesta no válida de la IA'); }
  }

  async function listModels(signal) {
    const r = await fetch(`${G}?pageSize=200&key=${encodeURIComponent(getKey())}`, { signal });
    if (!r.ok) return [];
    const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]);
    return ((await r.json()).models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent') && /flash/.test(m.name) && !/tts|image|live|audio|embedding|aqa|robotics|computer/.test(m.name))
      .map((m) => m.name.replace('models/', ''))
      .sort((a, b) => ver(b) - ver(a) || /lite/.test(b) - /lite/.test(a));
  }
  async function recognize(b64) {
    const tried = new Set(), fails = []; let queue = [ls(MODEL_LS), ...MODELS].filter(Boolean), listed = false, last;
    const t0 = Date.now();
    while (queue.length && Date.now() - t0 < 70000) {
      const m = queue.shift(); if (tried.has(m)) continue; tried.add(m);
      setMsg(`Analizando (${m})…`);
      const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
      try {
        const out = await gcall(m, b64, c.signal);
        try { localStorage.setItem(MODEL_LS, m); } catch {}
        return out;
      } catch (e) {
        last = e; fails.push(`${m}: ${e.name === 'AbortError' ? 'timeout' : e.status || 'error'}`); e.tried = fails;
        if (!(e.name === 'AbortError' || [404, 429, 503].includes(e.status))) throw e;
        if (e.status === 404 && ls(MODEL_LS) === m) { try { localStorage.removeItem(MODEL_LS); } catch {} }
        if (!queue.length && !listed) {
          listed = true; setMsg('Buscando modelos disponibles…');
          const lc = new AbortController(), lt = setTimeout(() => lc.abort(), 8000);
          queue = (await listModels(lc.signal).catch(() => [])).filter((x) => !tried.has(x)).slice(0, 4);
          clearTimeout(lt);
        }
      } finally { clearTimeout(t); }
    }
    throw last;
  }
  function toJpeg(src, w, h) {
    const m = Math.min(1, 512 / Math.max(w, h)), c = sc.cv;
    c.width = Math.round(w * m); c.height = Math.round(h * m);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7).split(',')[1];
  }
  async function analyze(b64) {
    setBusy(true, 'Analizando carta…');
    try {
      const r = await recognize(b64), id = r && r.found ? Math.round(+r.id) : 0, nm = r && r.name ? norm(r.name) : '';
      const p = (id >= 1 && id <= 1025 && byId(id)) || (nm && state.all.find((x) => x.id <= 1025 && norm(x.name) === nm));
      if (!p) throw new Error('nf');
      const num = r.cardNum ? String(r.cardNum).split('/')[0].trim() : '';
      const hint = num ? { cardNum: num, setTotal: +r.setTotal || null } : null;
      closeScanner();
      if (caught.has(p.id)) {
        showToast('¡Ya lo tenías registrado!');
        if (hint) await Promise.race([findCard(p.id, hint).catch(() => {}), wait(4000)]);
        openDetail(p.id);
      } else { register(p); if (hint) findCard(p.id, hint).catch(() => {}); }
    } catch (e) {
      setBusy(false, 'Encuadra la carta y pulsa Capturar'); sfx.error();
      if (e.message === 'nf') return showToast('No se reconoció la carta, intenta acercarla o mejorar la luz', 3500);
      console.error('Escáner:', e);
      const m = String(e.message || '').replace(/\s+/g, ' ').slice(0, 90);
      let msg;
      if (e.name === 'AbortError') msg = 'Timeout';
      else if (e.status) msg = `Error ${e.status}: ${m}`;
      else if (/fetch|network|load failed/i.test(m)) msg = 'Sin red';
      else msg = m ? `Error: ${m}` : 'Error desconocido';
      if (e.tried && e.tried.length) msg += ` · Probados: ${e.tried.join(' | ')}`;
      showToast(msg, 7000);
    }
  }
  function capture() {
    if (busy) return;
    const v = sc.video;
    if (!stream || !v.videoWidth) return showToast('La cámara aún no está lista');
    primeSpeech(); analyze(toJpeg(v, v.videoWidth, v.videoHeight));
  }
  function fromFile(f) {
    if (!f || busy) return;
    primeSpeech(); setBusy(true, 'Preparando foto…');
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { URL.revokeObjectURL(u); analyze(toJpeg(im, im.naturalWidth, im.naturalHeight)); };
    im.onerror = () => { URL.revokeObjectURL(u); setBusy(false, ''); showToast('No se pudo leer la imagen'); };
    im.src = u;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && !sc.root.hidden) closeScanner(); });

  /* ---------- Puerta de inicio: clave → empezar ---------- */
  const gate = { root: $('#gate'), key: $('#gateKey'), startP: $('#gateStartP'), input: $('#gateKeyInput'), err: $('#gateErr'), extra: $('#gateKeyExtra') };
  let editing = false;
  function showPanel(which) {
    gate.root.hidden = false; gate.key.hidden = which !== 'key'; gate.startP.hidden = which !== 'start';
    if (which === 'key') { gate.input.value = ''; gate.err.textContent = ''; gate.extra.hidden = !editing; setTimeout(() => gate.input.focus(), 80); }
  }
  function gateStep() {
    if (!getKey()) return showPanel('key');            // pantalla 1: solo si falta la clave
    if (!Intro.isDone()) return showPanel('start');    // pantalla 2: antes de la primera intro
    gate.root.hidden = true;                           // ya configurado: directo a la Pokédex
  }
  function saveGateKey() {
    const k = gate.input.value.trim();
    if (k.length < 10) { gate.err.textContent = 'Introduce una clave válida'; return; }
    try { localStorage.setItem(KEY_LS, k); } catch {}
    if (getKey() !== k) { gate.err.textContent = 'No se pudo guardar (¿modo privado?)'; return; }
    if (editing) { editing = false; gate.root.hidden = true; return showToast('Clave actualizada'); }
    gateStep();
  }

  /* ---------- Eventos ---------- */
  el.lid.addEventListener('click', openDex);
  el.lid.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDex(); } });
  el.btnClose.addEventListener('click', closeDex);
  el.btnIntro.addEventListener('click', async () => { await closeDex(); Intro.start(); });
  el.tabs.forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
  el.btnScan.addEventListener('click', openScanner);
  $('#scanClose').addEventListener('click', closeScanner);
  $('#shutter').addEventListener('click', capture);
  $('#file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; fromFile(f); });
  $('#manual').addEventListener('click', () => { closeScanner(); el.quick.hidden = false; setTimeout(() => el.quickInput.focus(), 80); });
  $('#gateKeySave').addEventListener('click', saveGateKey);
  gate.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveGateKey(); });
  $('#gateStart').addEventListener('click', () => { gate.root.hidden = true; Intro.start(); });
  $('#gateKeyCancel').addEventListener('click', () => { editing = false; gate.root.hidden = true; });
  $('#gateKeyDel').addEventListener('click', () => { try { localStorage.removeItem(KEY_LS); } catch {} editing = false; showPanel('key'); });
  { // ajustes ocultos: mantener pulsado 1,2 s el lente pequeño de la barra superior
    const lens = document.querySelector('.lens--sm'); let lp;
    lens.addEventListener('pointerdown', () => { lp = setTimeout(() => { editing = true; showPanel('key'); }, 1200); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => lens.addEventListener(ev, () => clearTimeout(lp)));
    lens.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  $('#quickGo').addEventListener('click', quickRegister);
  el.quickInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') quickRegister(); });
  document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.hidden = true; }));
  let searchTimer;
  el.search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.q = el.search.value; render(); }, 150); });
  el.gen.addEventListener('change', () => { state.gen = +el.gen.value; render(); });
  el.grid.addEventListener('click', (e) => {
    const c = e.target.closest('.card'); if (!c) return;
    const id = +c.dataset.id;
    if (caught.has(id)) openDetail(id); else { sfx.error(); showToast('Pokémon sin registrar'); }
  });

  init();
  gateStep();
})();