// Interactive FX layer: 3D holographic spring tilt (pointer + touch + gyro),
// magnetic button spotlights, tap ripples, and GPU-friendly particle/emoji physics.

export function createStoryFX({ canvas, stage, backdrop, reduceMotion, onSfx }) {
  const ctx = canvas?.getContext('2d');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  // ---- 1. Particle & Emoji Physics Canvas (sleeps at 0% CPU when empty) ----
  let particles = [];
  let fxFrame = 0;
  let lastFxTime = 0;
  let dpr = 1;

  function resizeFx() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  }
  resizeFx();
  window.addEventListener('resize', resizeFx, { passive: true });

  function stepFx(now) {
    if (!ctx) return;
    const dt = Math.min(0.036, Math.max(0.008, (now - (lastFxTime || now)) / 1000));
    lastFxTime = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive = [];
    for (const p of particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const t = p.age / p.life;

      if (p.kind === 'ring') {
        const radius = p.r0 + (p.r1 - p.r0) * (1 - (1 - t) ** 3);
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.55;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 2.6 * (1 - t));
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const fadeIn = Math.min(1, t / 0.12);
        const fadeOut = 1 - Math.max(0, (t - 0.58) / 0.42);
        const alpha = fadeIn * fadeOut;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        if (p.kind === 'emoji') {
          const scale = (0.55 + 0.45 * fadeIn) * (1 - t * 0.12);
          ctx.scale(scale, scale);
          ctx.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.emoji, 0, 0);
        } else {
          ctx.fillStyle = p.color;
          const s = p.size * (1 - t * 0.35);
          if (p.shape === 'star') {
            ctx.beginPath();
            for (let k = 0; k < 4; k++) {
              const a = (k * Math.PI) / 2;
              const b = a + Math.PI / 4;
              ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
              ctx.lineTo(Math.cos(b) * s * 0.34, Math.sin(b) * s * 0.34);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.roundRect(-s * 0.65, -s * 0.3, s * 1.3, s * 0.6, 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      alive.push(p);
    }

    particles = alive;
    if (particles.length) {
      fxFrame = requestAnimationFrame(stepFx);
    } else {
      fxFrame = 0;
      lastFxTime = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function wakeFx() {
    if (!fxFrame && particles.length && ctx) {
      resizeFx();
      lastFxTime = performance.now();
      fxFrame = requestAnimationFrame(stepFx);
    }
  }

  function paletteColors() {
    const story = stage?.querySelector('.story');
    const style = story ? getComputedStyle(story) : null;
    const accent = style?.getPropertyValue('--story-accent').trim() || '#e6ff80';
    const graphic = style?.getPropertyValue('--story-graphic').trim() || '#b994ff';
    return [accent, graphic, '#ffffff', '#ffe0a2'];
  }

  function burst(x, y, { count = 18, emojis = [], spread = Math.PI * 2, angle = -Math.PI / 2, speed = 260, ring = true, colors = null } = {}) {
    if (reduceMotion.matches || !ctx) return;
    if (particles.length > 140) particles = particles.slice(-90);
    const cols = colors || paletteColors();
    if (ring) {
      particles.push({ kind: 'ring', x, y, r0: 10, r1: 76, age: 0, life: 0.48, color: cols[0] });
    }
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.45 + Math.random() * 0.85);
      const useEmoji = emojis.length && (i < Math.min(emojis.length * 2, Math.ceil(count * 0.35)));
      if (useEmoji) {
        particles.push({
          kind: 'emoji',
          emoji: emojis[i % emojis.length],
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 45,
          gravity: 480,
          drag: 0.965,
          rot: (Math.random() - 0.5) * 0.6,
          vrot: (Math.random() - 0.5) * 4.5,
          size: 20 + Math.random() * 12,
          age: 0,
          life: 0.95 + Math.random() * 0.45,
        });
      } else {
        particles.push({
          kind: 'spark',
          shape: i % 3 === 0 ? 'star' : 'pill',
          color: cols[i % cols.length],
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 35,
          gravity: 540,
          drag: 0.955,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          size: 5 + Math.random() * 5.5,
          age: 0,
          life: 0.65 + Math.random() * 0.45,
        });
      }
    }
    wakeFx();
  }

  function celebrate(emojis = ['✨']) {
    if (reduceMotion.matches || !ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    burst(w * 0.28, h * 0.34, { count: 22, emojis, speed: 320, spread: Math.PI * 1.3, angle: -Math.PI / 2 });
    setTimeout(() => burst(w * 0.72, h * 0.32, { count: 22, emojis, speed: 320, spread: Math.PI * 1.3, angle: -Math.PI / 2 }), 140);
  }

  function emojiFountain(x, y, glyph, combo = 1) {
    if (reduceMotion.matches || !ctx) return;
    const count = Math.min(26, 7 + Math.floor(combo / 3) * 2);
    burst(x, y, {
      count,
      emojis: [glyph],
      spread: Math.PI * 0.85,
      angle: -Math.PI / 2,
      speed: 310 + Math.min(180, combo * 14),
      ring: combo % 5 === 0,
    });
  }

  function tearSpark(x, y) {
    if (reduceMotion.matches || !ctx) return;
    burst(x, y, {
      count: 6,
      emojis: [],
      spread: Math.PI * 1.15,
      angle: -Math.PI * 0.65,
      speed: 220,
      ring: false,
    });
  }

  function packSupernova(x, y, emojis = ['✨']) {
    if (reduceMotion.matches || !ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    burst(x, y, {
      count: 42,
      emojis: emojis.slice(0, 3),
      spread: Math.PI * 2,
      angle: -Math.PI / 2,
      speed: 440,
      ring: true,
    });
    setTimeout(() => {
      burst(w * 0.26, h * 0.44, { count: 24, emojis: emojis.slice(0, 2), spread: Math.PI * 1.25, angle: -Math.PI * 0.35, speed: 360, ring: false });
      burst(w * 0.74, h * 0.44, { count: 24, emojis: emojis.slice(0, 2), spread: Math.PI * 1.25, angle: -Math.PI * 0.65, speed: 360, ring: false });
    }, 150);
    setTimeout(() => {
      burst(x, Math.max(80, y - 70), { count: 18, emojis: ['✨'], spread: Math.PI * 1.5, angle: -Math.PI / 2, speed: 260, ring: true });
    }, 340);
  }

  // ---- 2. 3D Holographic Spring Tilt (Mouse + Touch + Passive Gyro) ----
  const holoState = new WeakMap();
  const activeHolos = new Set();
  let holoFrame = 0;
  let gyroOffset = { rx: 0, ry: 0, active: false };

  function getHolo(el) {
    let s = holoState.get(el);
    if (!s) {
      s = { rx: 0, ry: 0, hx: 50, hy: 50, o: 0, trx: 0, try: 0, thx: 50, thy: 50, to: 0, engaged: false };
      holoState.set(el, s);
    }
    return s;
  }

  function stepHolo() {
    let keepGoing = false;
    for (const el of [...activeHolos]) {
      if (!el.isConnected) {
        activeHolos.delete(el);
        continue;
      }
      const s = holoState.get(el);
      if (!s) { activeHolos.delete(el); continue; }
      const lerp = s.engaged ? 0.2 : 0.12;
      s.rx += (s.trx - s.rx) * lerp;
      s.ry += (s.try - s.ry) * lerp;
      s.hx += (s.thx - s.hx) * lerp;
      s.hy += (s.thy - s.hy) * lerp;
      s.o += (s.to - s.o) * lerp;

      el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
      el.style.setProperty('--hx', `${s.hx.toFixed(1)}%`);
      el.style.setProperty('--hy', `${s.hy.toFixed(1)}%`);
      el.style.setProperty('--holo-o', s.o.toFixed(3));

      const settled = !s.engaged
        && Math.abs(s.rx - s.trx) < 0.04
        && Math.abs(s.ry - s.try) < 0.04
        && Math.abs(s.o - s.to) < 0.008;

      if (settled) {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--holo-o', '0');
        el.classList.remove('holo-active');
        activeHolos.delete(el);
      } else {
        keepGoing = true;
      }
    }
    if (keepGoing) {
      holoFrame = requestAnimationFrame(stepHolo);
    } else {
      holoFrame = 0;
    }
  }

  function wakeHolo(el) {
    activeHolos.add(el);
    if (!holoFrame) holoFrame = requestAnimationFrame(stepHolo);
  }

  function updateHoloFromPoint(el, clientX, clientY) {
    if (reduceMotion.matches) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const strength = el.dataset.holo === 'soft' ? 5.5 : 10.5;
    const s = getHolo(el);
    s.engaged = true;
    s.trx = (0.5 - ny) * strength * 2;
    s.try = (nx - 0.5) * strength * 2;
    s.thx = nx * 100;
    s.thy = ny * 100;
    s.to = 1;
    el.classList.add('holo-active');
    wakeHolo(el);
  }

  function releaseHolo(el) {
    if (!el) return;
    const s = holoState.get(el);
    if (!s) return;
    s.engaged = false;
    s.trx = 0;
    s.try = 0;
    s.thx = 50;
    s.thy = 50;
    s.to = 0;
    wakeHolo(el);
  }

  let currentHolo = null;
  let currentMag = null;
  const magSelector = '.story-next, .story-back, .story-card-download, .story-detail-btn, .story-round, .story-pill-button';

  function resetMag(el) {
    if (!el) return;
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
    el.style.removeProperty('--bx');
    el.style.removeProperty('--by');
  }

  function stageCoords(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    ];
  }

  const interactiveOrContent = 'button, a, input, select, textarea, summary, [role="button"], [data-action], [data-holo], [data-tl-wrap], [data-pack-scene], .story-head, .story-cover-copy, .story-moment-content, .story-award-content, .story-network-content, .story-fact, .story-facts, .story-bars, .story-word-rank, .story-ranking, .story-top-pager, .story-chips, .quiz-panel, .story-award-winners, .story-record-quote, .story-event-quote, .story-card-scene, .story-summary-card, .story-duo, .story-cover-art, h1, h2, p, blockquote, li';
  const isFreeBackdrop = (target) => stage?.contains(target) && !target.closest?.(interactiveOrContent);

  // Unified pointer move across stage & controls
  document.addEventListener('pointermove', (event) => {
    if (reduceMotion.matches) return;
    if (isFreeBackdrop(event.target)) {
      const [nx, ny] = stageCoords(event.clientX, event.clientY);
      backdrop?.pointer(nx, ny, true);
    } else if (stage?.contains(event.target)) {
      backdrop?.pointer(0.5, 0.5, false);
    }
    // 3D Holo cards work with both mouse hover AND touch glide
    const holo = event.target.closest?.('[data-holo]');
    if (holo && (event.pointerType === 'mouse' || event.buttons > 0 || event.pointerType === 'touch')) {
      if (currentHolo && currentHolo !== holo) releaseHolo(currentHolo);
      currentHolo = holo;
      updateHoloFromPoint(holo, event.clientX, event.clientY);
    } else if (currentHolo && event.pointerType === 'mouse') {
      releaseHolo(currentHolo);
      currentHolo = null;
    }

    // Magnetic button pull & cursor spotlight (fine mouse pointers only)
    if (finePointer.matches && event.pointerType === 'mouse') {
      const btn = event.target.closest?.(magSelector);
      if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
        if (currentMag && currentMag !== btn) resetMag(currentMag);
        currentMag = btn;
        const rect = btn.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (event.clientY - rect.top) / Math.max(1, rect.height);
        btn.style.setProperty('--bx', `${(nx * 100).toFixed(1)}%`);
        btn.style.setProperty('--by', `${(ny * 100).toFixed(1)}%`);
        btn.style.setProperty('--mx', `${((nx - 0.5) * 6).toFixed(2)}px`);
        btn.style.setProperty('--my', `${((ny - 0.5) * 4.5).toFixed(2)}px`);
      } else if (currentMag) {
        resetMag(currentMag);
        currentMag = null;
      }
    }
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    if (reduceMotion.matches) return;
    const holo = event.target.closest?.('[data-holo]');
    if (holo) {
      currentHolo = holo;
      updateHoloFromPoint(holo, event.clientX, event.clientY);
    }
    if (isFreeBackdrop(event.target)) {
      const [nx, ny] = stageCoords(event.clientX, event.clientY);
      backdrop?.pointer(nx, ny, true);
      backdrop?.ripple(nx, ny);
    }
    // Tactile tap spotlight on buttons for touch & mouse
    const btn = event.target.closest?.('button, a.button, a.story-round');
    if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--bx', `${(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100).toFixed(1)}%`);
      btn.style.setProperty('--by', `${(((event.clientY - rect.top) / Math.max(1, rect.height)) * 100).toFixed(1)}%`);
    }
  }, { passive: true });

  const releaseAll = () => {
    if (currentHolo) {
      releaseHolo(currentHolo);
      currentHolo = null;
    }
    if (currentMag) {
      resetMag(currentMag);
      currentMag = null;
    }
    backdrop?.pointer(0.5, 0.5, false);
  };
  document.addEventListener('pointerup', () => {
    if (currentHolo && !finePointer.matches) {
      releaseHolo(currentHolo);
      currentHolo = null;
    }
  }, { passive: true });
  document.addEventListener('pointercancel', releaseAll, { passive: true });
  document.addEventListener('pointerleave', releaseAll, { passive: true });

  // Passive mobile gyroscope tilt (Android & supported mobile browsers; never nags with popups)
  if (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    window.addEventListener('deviceorientation', (event) => {
      if (reduceMotion.matches || finePointer.matches || currentHolo) return;
      if (event.gamma === null || event.beta === null) return;
      const gx = Math.max(-1, Math.min(1, event.gamma / 28));
      const gy = Math.max(-1, Math.min(1, (event.beta - 45) / 28));
      gyroOffset = { rx: -gy * 7.5, ry: gx * 8.5, active: true };
      const card = stage?.querySelector('[data-holo]');
      if (!card) return;
      const s = getHolo(card);
      s.engaged = true;
      s.trx = gyroOffset.rx;
      s.try = gyroOffset.ry;
      s.thx = (0.5 + gx * 0.45) * 100;
      s.thy = (0.5 + gy * 0.45) * 100;
      s.to = Math.min(0.95, Math.hypot(gx, gy) * 1.15);
      card.classList.add('holo-active');
      wakeHolo(card);
    }, { passive: true });
  }

  function pulseAt(el, options = {}) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Number.isFinite(options.x) ? options.x : rect.left + rect.width / 2;
    const y = Number.isFinite(options.y) ? options.y : rect.top + rect.height / 2;
    burst(x, y, options);
    onSfx?.(options.sfx || 'spark');
  }

  function clear() {
    particles = [];
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (currentHolo) { releaseHolo(currentHolo); currentHolo = null; }
  }

  reduceMotion.addEventListener('change', ({ matches }) => {
    if (matches) clear();
  });

  return { burst, celebrate, emojiFountain, pulseAt, tearSpark, packSupernova, clear };
}
