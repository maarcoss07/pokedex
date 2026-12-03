(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const el = {
    device: $('#device'), lid: $('#lid'), lens: $('#lens'), leds: [...document.querySelectorAll('#leds .led')],
    inner: $('#inner'), flash: $('#flash'), counter: $('#counter'), grid: $('#grid'), empty: $('#empty'),
    tabs: [...document.querySelectorAll('.tab')], btnClose: $('#btnClose'), btnScan: $('#btnScan'), btnIntro: $('#btnIntro'), toast: $('#toast')
  };
  const state = { phase: 'closed', tab: 'special', national: [] }; // national: se llenará con PokéAPI (Fase 2)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
    error() { beep(220, 0, 0.18, 'sawtooth', 0.06); }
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
    setPhase('powering');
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
    el.device.classList.add('is-closing'); // hook para Fase 2 (animación de cierre específica)
    await wait(50);
    setPhase('closed'); el.device.classList.remove('is-closing');
  }

  /* ---------- Render ---------- */
  const pad = (n) => String(n).padStart(3, '0');

  function cardHTML(c) {
    const art = c.unlocked && c.image ? `<img src="${c.image}" alt="${c.name}" loading="lazy">` : '?';
    return `<button class="card ${c.unlocked ? 'is-unlocked' : 'is-locked'}" data-id="${c.id}" aria-label="${c.unlocked ? c.name : 'Carta bloqueada'}">
      <span class="card__num">Nº ${pad(c.number)}</span><span class="card__art">${art}</span>
      <span class="card__name">${c.unlocked ? c.name : '???'}</span></button>`;
  }

  function updateCounter(list) {
    el.counter.textContent = `${list.filter((c) => c.unlocked).length} / ${list.length}`;
  }

  function render() {
    const list = state.tab === 'special' ? CUSTOM_CARDS : state.national;
    updateCounter(list);
    el.grid.innerHTML = list.map(cardHTML).join('');
    const empty = list.length === 0;
    el.empty.hidden = !empty;
    if (empty) el.empty.innerHTML = '<strong>Pokédex Nacional vacía</strong><span>Los Pokémon oficiales llegarán pronto.</span>';
    el.grid.hidden = empty;
  }

  function setTab(tab) {
    if (tab === state.tab) return;
    state.tab = tab; sfx.tab();
    el.tabs.forEach((t) => { const on = t.dataset.tab === tab; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', on); });
    el.grid.parentElement.scrollTop = 0;
    render();
  }

  /* ---------- Eventos ---------- */
  el.lid.addEventListener('click', openDex);
  el.lid.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDex(); } });
  el.btnClose.addEventListener('click', closeDex);
  el.btnIntro.addEventListener('click', async () => { await closeDex(); Intro.start(); });
  el.tabs.forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
  el.btnScan.addEventListener('click', () => { sfx.error(); showToast('Escáner en construcción'); });
  // Delegación: Fase 2 -> openDetail(id)
  el.grid.addEventListener('click', (e) => {
    const card = e.target.closest('.card'); if (!card) return;
    showToast(card.classList.contains('is-locked') ? 'Carta aún sin descubrir' : 'Detalle próximamente');
  });

  render();
  if (!Intro.isDone()) Intro.start();
})();
