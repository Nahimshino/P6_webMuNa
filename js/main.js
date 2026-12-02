import {
  animate,
  createTimeline,
  createAnimatable,
  stagger,
  utils,
} from './vendor/anime.esm.min.js';

window.__munaReady = true;

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motion = root.classList.contains('anim');
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

/* =========================================================
   UI: menú, lightbox, video y formulario
   ========================================================= */
const toggle = $('.nav__toggle');
const menu = $('#menu');
const setMenu = (open) => {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('.sr-only').textContent = open ? 'Cerrar menú' : 'Abrir menú';
  menu.classList.toggle('is-open', open);
};
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
});
window.matchMedia('(min-width: 900px)').addEventListener('change', (mq) => { if (mq.matches) setMenu(false); });

/* ---- Navbar: la barra de color se queda bajo la sección actual ---- */
const spyLinks = $$('.nav__links a');
const spySections = spyLinks.map((a) => $(a.getAttribute('href')));
let spyTicking = false;
function updateSpy() {
  spyTicking = false;
  const line = window.innerHeight * 0.4;
  let active = -1;
  spySections.forEach((sec, i) => {
    const r = sec.getBoundingClientRect();
    if (r.top <= line && r.bottom > line) active = i;
  });
  spyLinks.forEach((a, i) => {
    if (i === active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}
const requestSpy = () => { if (!spyTicking) { spyTicking = true; requestAnimationFrame(updateSpy); } };
window.addEventListener('scroll', requestSpy, { passive: true });
window.addEventListener('resize', requestSpy);
updateSpy();

/* ---- Barras del landing: de "Épocas" hasta el final del navbar ---- */
const heroBars = $('.hero__bars');
const desktopNav = window.matchMedia('(min-width: 900px)');
function placeHeroBars() {
  if (!desktopNav.matches) {
    heroBars.style.removeProperty('left');
    heroBars.style.removeProperty('right');
    heroBars.style.removeProperty('width');
    return;
  }
  const hero = heroBars.parentElement.getBoundingClientRect();
  const start = spyLinks[0].getBoundingClientRect();
  const end = $('.nav__menu .btn').getBoundingClientRect();
  heroBars.style.left = `${start.left - hero.left}px`;
  heroBars.style.right = 'auto';
  heroBars.style.width = `${end.right - start.left}px`;
}
placeHeroBars();
window.addEventListener('resize', placeHeroBars);
desktopNav.addEventListener('change', placeHeroBars);
if (document.fonts) document.fonts.ready.then(placeHeroBars);

const dialog = $('.lightbox');
const dialogImg = $('.lightbox__img');
let opener = null;
$$('[data-lightbox]').forEach((btn) => {
  btn.addEventListener('click', () => {
    opener = btn;
    dialogImg.src = btn.dataset.lightbox;
    dialogImg.alt = btn.dataset.alt || '';
    dialog.showModal();
  });
});
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { dialogImg.removeAttribute('src'); if (opener) opener.focus(); });

const video = $('.launch__video');
const syncVideo = () => {
  if (reduceMotion.matches) video.pause();
  else video.play().catch(() => {});
};
syncVideo();
reduceMotion.addEventListener('change', syncVideo);

const form = $('.signup');
const input = $('#email');
const msg = $('.signup__msg');
const show = (text, type) => { msg.textContent = text; msg.className = 'signup__msg is-' + type; };
input.addEventListener('input', () => {
  if (input.getAttribute('aria-invalid') === 'true' && input.validity.valid) {
    input.removeAttribute('aria-invalid');
    msg.textContent = ''; msg.className = 'signup__msg';
  }
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = input.value.trim();
  if (!value || !input.validity.valid) {
    input.setAttribute('aria-invalid', 'true');
    show(value ? 'Revisa el correo: debe tener el formato nombre@correo.com.' : 'Escribe tu correo para recibir novedades.', 'error');
    input.focus();
    return;
  }
  input.removeAttribute('aria-invalid');
  show('Listo. Te escribiremos a ' + value + ' con las novedades del MuNa.', 'ok');
  form.reset();
});

/* =========================================================
   Piezas del hero: al hacer clic, la elegida pasa al centro
   y la del centro baja al lugar que dejó libre.
   ========================================================= */
const SLOTS = {
  center: { left: 16, top: 0, width: 68, height: 62 },
  left: { left: 0, top: 62, width: 28, height: 34 },
  right: { left: 72, top: 62, width: 28, height: 34 },
};
const pieces = $$('.hp');
const caption = $('.hero__caption');
let swapping = false;

/* Inventario completo: las piezas laterales (no seleccionadas) van rotando por aquí */
const INVENTORY = [
  { key: 'pieza4', name: 'Máscara solar', kind: 'Orfebrería', w: 487, h: 431 },
  { key: 'pieza2', name: 'Figura sedente', kind: 'Cerámica', w: 276, h: 387 },
  { key: 'pieza7', name: 'Máscara de oro', kind: 'Orfebrería', w: 299, h: 244 },
  { key: 'pieza5', name: 'Figura de pie', kind: 'Cerámica', w: 333, h: 418 },
  { key: 'pieza1', name: 'Vasija zoomorfa', kind: 'Cerámica', w: 348, h: 177 },
  { key: 'pieza8', name: 'Figura con orejeras', kind: 'Cerámica', w: 161, h: 263 },
  { key: 'pieza6', name: 'Figura con tocado', kind: 'Cerámica', w: 145, h: 417 },
  { key: 'pieza3', name: 'Figura con gorro', kind: 'Cerámica', w: 134, h: 283 },
].map((p) => ({ ...p, src: `assets/img/${p.key}.webp` }));

const pieceOf = (btn) => INVENTORY.find((p) => p.key === btn.dataset.key);

/** Pone una pieza del inventario dentro de un botón del hero. */
function applyPiece(btn, piece) {
  const img = $('img', btn);
  img.src = piece.src;
  img.width = piece.w;
  img.height = piece.h;
  // Sin agrandar más de ~30 % sobre su tamaño real: así ninguna se ve borrosa al centro
  img.style.maxWidth = `${Math.round(piece.w * 1.3)}px`;
  img.style.maxHeight = `${Math.round(piece.h * 1.3)}px`;
  btn.dataset.key = piece.key;
  btn.dataset.name = piece.name;
  btn.dataset.kind = piece.kind;
}

// Estado inicial: identifica las tres piezas del HTML y arma la cola con el resto
pieces.forEach((btn) => {
  const key = $('img', btn).getAttribute('src').match(/pieza\d/)[0];
  applyPiece(btn, INVENTORY.find((p) => p.key === key));
});
const queue = INVENTORY.filter((p) => !pieces.some((b) => b.dataset.key === p.key));
// Precarga para que las piezas nuevas entren sin parpadeo
INVENTORY.forEach((p) => { const im = new Image(); im.src = p.src; });

let rotating = false;
let rotateTimer = null;
let rotateSide = 'left';
let rotateHold = false;      // cursor o foco sobre las piezas: no cambiar bajo la mano
let heroInView = true;
let rotateEnabled = false;

const play = (target, params) => new Promise((resolve) => animate(target, { ...params, onComplete: resolve }));

function scheduleRotate(delay = 4200) {
  clearTimeout(rotateTimer);
  if (rotateEnabled && !rotateHold && heroInView && !document.hidden) {
    rotateTimer = setTimeout(rotatePiece, delay);
  }
}

/** Cambia una pieza lateral por la siguiente del inventario (sale y entra animada). */
async function rotatePiece() {
  if (swapping || rotating) { scheduleRotate(1200); return; }
  const btn = pieces.find((p) => p.dataset.slot === rotateSide);
  rotateSide = rotateSide === 'left' ? 'right' : 'left';
  // Nunca dos veces la misma pieza: solo entra una que no esté ya en pantalla
  const onScreen = new Set(pieces.map((p) => p.dataset.key));
  const pick = queue.findIndex((p) => !onScreen.has(p.key));
  if (pick === -1) { scheduleRotate(); return; }
  const [incoming] = queue.splice(pick, 1);
  queue.push(pieceOf(btn));
  rotating = true;

  await play(btn, { opacity: [1, 0], translateY: [0, 46], scale: [1, 0.72], rotate: [0, rotateSide === 'left' ? 8 : -8], duration: 520, ease: 'inBack(1.6)' });
  applyPiece(btn, incoming);
  labelPieces();
  try { await $('img', btn).decode(); } catch (e) { /* ya está en caché */ }
  await play(btn, { opacity: [0, 1], translateY: [-46, 0], scale: [0.72, 1], rotate: [rotateSide === 'left' ? 8 : -8, 0], duration: 900, ease: 'outBack(1.5)' });

  rotating = false;
  scheduleRotate();
}

function initPieceRotation() {
  rotateEnabled = true;
  const box = $('.hero__pieces');
  box.addEventListener('pointerenter', () => { rotateHold = true; clearTimeout(rotateTimer); });
  box.addEventListener('pointerleave', () => { rotateHold = false; scheduleRotate(2400); });
  box.addEventListener('focusin', () => { rotateHold = true; clearTimeout(rotateTimer); });
  box.addEventListener('focusout', () => { rotateHold = false; scheduleRotate(2400); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(rotateTimer); else scheduleRotate(); });
  let firstCheck = true;
  new IntersectionObserver(([entry]) => {
    heroInView = entry.isIntersecting;
    if (firstCheck) { firstCheck = false; return; }   // el primer aviso es solo el estado inicial
    if (heroInView) scheduleRotate(2400); else clearTimeout(rotateTimer);
  }, { threshold: 0.2 }).observe(box);
  scheduleRotate(5200);
}

function labelPieces() {
  pieces.forEach((p) => {
    const center = p.dataset.slot === 'center';
    if (center) p.setAttribute('aria-current', 'true'); else p.removeAttribute('aria-current');
    p.setAttribute('aria-label', center ? `${p.dataset.name}, pieza al centro` : `Ver ${p.dataset.name.toLowerCase()} al centro`);
  });
}

function setCaption(piece) {
  const inner = $('.line__in', caption);
  const html = `<strong>${piece.dataset.name}</strong> ${piece.dataset.kind}`;
  if (!motion) { inner.innerHTML = html; return; }
  createTimeline()
    .add(inner, { translateY: ['0%', '-110%'], duration: 380, ease: 'inQuad', onComplete: () => { inner.innerHTML = html; } })
    .add(inner, { translateY: ['110%', '0%'], duration: 700, ease: 'outExpo' });
}

pieces.forEach((piece) => {
  piece.addEventListener('click', () => {
    if (piece.dataset.slot === 'center' || swapping || rotating) return;
    clearTimeout(rotateTimer);
    const center = pieces.find((p) => p.dataset.slot === 'center');
    const freed = piece.dataset.slot;

    const finish = () => {
      piece.dataset.slot = 'center';
      center.dataset.slot = freed;
      [piece, center].forEach((el) => ['left', 'top', 'width', 'height', 'z-index'].forEach((prop) => el.style.removeProperty(prop)));
      labelPieces();
      swapping = false;
      scheduleRotate();
    };

    setCaption(piece);
    if (!motion) { finish(); return; }

    swapping = true;
    const to = (slot) => ({
      left: `${SLOTS[slot].left}%`, top: `${SLOTS[slot].top}%`,
      width: `${SLOTS[slot].width}%`, height: `${SLOTS[slot].height}%`,
    });
    piece.style.zIndex = 4;
    center.style.zIndex = 3;
    animate(piece, { ...to('center'), duration: 1100, ease: 'inOutExpo' });
    animate(center, { ...to(freed), duration: 1100, delay: 60, ease: 'inOutExpo', onComplete: finish });
    // Pequeño giro de la pieza que llega, para que el cambio se sienta físico
    animate($('img', piece), { rotate: [{ to: -6, duration: 500 }, { to: 0, duration: 600 }], ease: 'inOutSine' });
  });
});
labelPieces();

/* =========================================================
   Frase rotativa del hero: sale hacia arriba y entra la
   siguiente con el siguiente color de la paleta.
   ========================================================= */
const phrases = $$('.rotator__phrase');
let phraseIndex = 0;
let phraseTimer = null;

function scheduleNextPhrase(delay = 3600) {
  clearTimeout(phraseTimer);
  if (!document.hidden) phraseTimer = setTimeout(nextPhrase, delay);
}

function nextPhrase() {
  const current = phrases[phraseIndex];
  const nextIndex = (phraseIndex + 1) % phrases.length;
  const next = phrases[nextIndex];
  const outLines = $$('.line__in', current);
  const inLines = $$('.line__in', next);
  utils.set(inLines, { translateY: '110%' });
  next.classList.remove('is-off');

  createTimeline({
    onComplete: () => {
      current.classList.add('is-off');
      current.setAttribute('aria-hidden', 'true');
      next.removeAttribute('aria-hidden');
      phraseIndex = nextIndex;
      scheduleNextPhrase();
    },
  })
    .add(outLines, { translateY: ['0%', '-110%'], duration: 650, delay: stagger(80), ease: 'inExpo' }, 0)
    .add(inLines, { translateY: ['110%', '0%'], duration: 1000, delay: stagger(100), ease: 'outExpo' }, 560);
}

function initRotator() {
  phrases.forEach((p, i) => {
    p.hidden = false;
    if (i > 0) { p.classList.add('is-off'); p.setAttribute('aria-hidden', 'true'); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(phraseTimer); else scheduleNextPhrase();
  });
}

/* =========================================================
   Animaciones (anime.js). Solo si no se pidió reducir movimiento.
   ========================================================= */
if (motion) initMotion();

function onView(el, fn, threshold = 0.25) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { io.unobserve(entry.target); fn(entry.target); }
    });
  }, { threshold });
  io.observe(el);
}

/** Envuelve cada carácter (o palabra) en un span, sin romper la lectura. */
function split(el, mode) {
  const text = el.textContent.trim();
  el.textContent = '';
  const parts = mode === 'words' ? text.split(/\s+/) : Array.from(text);
  return parts.map((part, i) => {
    const span = document.createElement('span');
    span.className = mode === 'words' ? 'w' : 'ch';
    span.textContent = part;
    el.appendChild(span);
    if (mode === 'words' && i < parts.length - 1) el.appendChild(document.createTextNode(' '));
    return span;
  });
}

function countUp(el, duration = 1600) {
  const to = Number(el.dataset.count);
  const from = Number(el.dataset.from || 0);
  const counter = { v: from };
  el.textContent = from;
  animate(counter, {
    v: to,
    duration,
    ease: 'outExpo',
    onUpdate: () => { el.textContent = Math.round(counter.v); },
  });
}

function floatLoop(el, i) {
  const amp = 6 + (i % 3) * 4;
  animate(el, {
    translateY: [-amp, amp],
    duration: 2800 + i * 330,
    ease: 'inOutSine',
    loop: true,
    alternate: true,
  });
}

/** Barras que se mecen como banderolas colgadas. */
function sway(bars) {
  bars.forEach((bar) => animate(bar, {
    scaleY: [1, utils.random(0.7, 1.12, 2)],
    duration: utils.random(1800, 3200),
    ease: 'inOutSine', loop: true, alternate: true,
  }));
}

function initMotion() {
  // Estados de partida del hero
  utils.set('.rotator', { opacity: 1 });
  phrases.forEach((p, i) => { p.hidden = false; if (i > 0) p.classList.add('is-off'); });
  utils.set($$('.line__in', phrases[0]), { translateY: '110%' });
  utils.set('.hero__caption', { opacity: 1 });
  utils.set($$('.hero__caption .line__in'), { translateY: '110%' });

  /* ---- Hero: el logo se arma, las letras suben y las piezas aparecen ---- */
  createTimeline({ defaults: { ease: 'outExpo', duration: 1200 } })
    .add('.hero__m-top', { opacity: [0, 1], translateY: ['-35%', '0%'] }, 0)
    .add('.hero__m-bottom', { opacity: [0, 1], translateX: ['45%', '0%'], translateY: ['20%', '0%'] }, 160)
    .add('.hero__word .ch', { opacity: [0, 1], translateY: ['70%', '0%'], rotate: [10, 0], delay: stagger(70) }, 220)
    .add('.hero__sub', { opacity: [0, 1], translateY: [14, 0] }, 650)
    .add($$('.line__in', phrases[0]), { translateY: ['110%', '0%'], duration: 1000, delay: stagger(100) }, 760)
    .add('.hero__ctas', { opacity: [0, 1], translateY: [28, 0] }, 1000)
    .add('.hp', { opacity: [0, 1], scale: [0.8, 1], delay: stagger(140) }, 300)
    .add('.hero__caption .line__in', { translateY: ['110%', '0%'], duration: 900 }, 900)
    .add('.hero__bars rect', {
      opacity: [0, 1], scaleY: [0, 1], duration: 1100, delay: stagger(50),
      onComplete: () => sway($$('.hero__bars rect')),
    }, 100)
    .add('.hero__note', { opacity: [0, 1] }, 1200);

  $$('.hp img').forEach(floatLoop);
  initRotator();
  initPieceRotation();
  scheduleNextPhrase(4200);

  /* ---- Franja tipo banderola: las barras caen escalonadas ---- */
  onView($('.band'), () => {
    animate('.band polygon', {
      opacity: [0, 1], scaleY: [0, 1], duration: 1000, delay: stagger(40, { from: 'center' }), ease: 'outExpo',
    });
  }, 0.3);

  /* ---- Manifiesto: las palabras se encienden al ritmo del scroll ---- */
  const manifesto = $('.manifesto__text');
  const words = split(manifesto, 'words');
  const wordsAnim = animate(words, {
    opacity: [0.2, 1],
    duration: 400,
    delay: stagger(60),
    ease: 'linear',
    autoplay: false,
  });
  const syncWords = () => {
    const r = manifesto.getBoundingClientRect();
    const vh = window.innerHeight;
    const start = vh * 0.9;
    const end = vh * 0.35;
    const p = utils.clamp((start - r.top) / (start - end + r.height * 0.6), 0, 1);
    wordsAnim.seek(p * wordsAnim.duration);
  };
  window.addEventListener('scroll', syncWords, { passive: true });
  window.addEventListener('resize', syncWords);
  syncWords();

  $$('[data-count]').forEach((el) => onView(el, () => countUp(el), 0.6));

  /* ---- Épocas: el nombre sube letra a letra y el logo se ensambla ---- */
  $$('.era').forEach((era) => {
    const chars = split($('.era__name', era), 'chars');
    utils.set(chars, { opacity: 0 });
    utils.set($$('.era__period, .era__desc, .expo', era), { opacity: 0 });
    const frags = $$('.glyph__frag', era);

    onView(era, () => {
      animate(chars, { opacity: [0, 1], translateY: ['90%', '0%'], duration: 900, delay: stagger(35), ease: 'outExpo' });

      frags.forEach((frag) => {
        const dir = Number(frag.dataset.from);
        animate(frag, {
          opacity: [0, 1],
          translateX: [`${dir * 55}%`, '0%'],
          translateY: [`${dir * 35}%`, '0%'],
          rotate: [dir * 28, 0],
          duration: 1400,
          delay: dir > 0 ? 180 : 0,
          ease: 'outExpo',
          onComplete: () => {
            if (dir > 0) {
              animate(frag, {
                translateX: ['0%', '3%'], translateY: ['0%', '2%'], rotate: [0, 2],
                duration: 1800, ease: 'inOutSine', loop: true, alternate: true,
              });
            }
          },
        });
      });

      animate($$('.era__period, .era__desc, .expo', era), {
        opacity: [0, 1], translateY: [24, 0], duration: 900, delay: stagger(110, { start: 250 }), ease: 'outExpo',
      });
    }, 0.3);
  });

  /* ---- Colección: barras colgantes, piezas que entran, flotan y siguen al cursor ---- */
  const bars = $$('.coleccion__bars rect');
  onView($('.coleccion'), () => {
    animate(bars, {
      opacity: [0, 1], scaleY: [0, 1], duration: 1100, delay: stagger(45), ease: 'outExpo',
      onComplete: () => sway(bars),
    });
  }, 0.1);

  const stage = $('.stage');
  onView(stage, () => {
    animate('.pc', {
      opacity: [0, 1], translateY: [70, 0], scale: [0.8, 1],
      duration: 1100, delay: stagger(110), ease: 'outBack(1.3)',
    });
  }, 0.15);
  $$('.stage .float').forEach((img, i) => floatLoop(img, i + 3));

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (finePointer.matches) {
    const figures = $$('.pc').map((pc) => ({
      depth: Number(pc.dataset.depth || 1),
      anim: createAnimatable($('figure', pc), { translateX: 900, translateY: 900, ease: 'outQuad' }),
    }));
    const section = $('.coleccion');
    section.addEventListener('pointermove', (e) => {
      const r = section.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      figures.forEach(({ depth, anim }) => {
        anim.translateX(dx * depth * -46);
        anim.translateY(dy * depth * -30);
      });
    });
    section.addEventListener('pointerleave', () => {
      figures.forEach(({ anim }) => { anim.translateX(0); anim.translateY(0); });
    });
  }

  /* ---- Marquesina infinita (se detiene al pasar el cursor) ---- */
  const marquee = animate('.marquee__track', { translateX: ['0%', '-50%'], duration: 30000, ease: 'linear', loop: true });
  const marqueeEl = $('.marquee');
  marqueeEl.addEventListener('pointerenter', () => marquee.pause());
  marqueeEl.addEventListener('pointerleave', () => marquee.play());

  /* ---- Ciudad: barras inclinadas que cuelgan ---- */
  onView($('.slants'), () => {
    animate('.slants polygon', {
      opacity: [0, 1], scaleY: [0, 1], duration: 900, delay: stagger(45, { from: 'center' }), ease: 'outExpo',
    });
  }, 0.5);

  /* ---- Footer: las cuatro líneas se extienden ---- */
  const footLines = $$('.footer__lines i');
  utils.set(footLines, { scaleX: 0, transformOrigin: (el, i) => (i % 2 ? '100% 50%' : '0% 50%') });
  onView($('.footer__lines'), () => {
    animate(footLines, { scaleX: [0, 1], duration: 1100, delay: stagger(120), ease: 'inOutExpo' });
  }, 0.5);
}

