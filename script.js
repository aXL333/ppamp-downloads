// Keep the release page usable without JavaScript; this adds only subtle polish.
const header = document.querySelector('.site-header');
const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 12);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

const details = document.querySelectorAll('.faq-list details');
for (const item of details) {
  item.addEventListener('toggle', () => {
    if (item.open) for (const other of details) if (other !== item) other.open = false;
  });
}

const heroArt = document.querySelector('.hero-art');
const motionToggle = document.querySelector('.motion-toggle');
const motionLabel = motionToggle?.querySelector('.motion-label');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setMotionPaused(paused) {
  heroArt?.classList.toggle('is-paused', paused);
  if (motionToggle) {
    motionToggle.setAttribute('aria-pressed', String(paused));
    motionToggle.setAttribute('aria-label', paused ? 'Play site motion' : 'Pause site motion');
  }
  if (motionLabel) motionLabel.textContent = paused ? 'Play motion' : 'Pause motion';
}

setMotionPaused(reducedMotion.matches);
motionToggle?.addEventListener('click', () => setMotionPaused(!heroArt?.classList.contains('is-paused')));
reducedMotion.addEventListener('change', event => setMotionPaused(event.matches));

// Native disclosures also work without JS. Hover previews can be pinned by clicking.
const highlights = document.querySelectorAll('.signal');
let preview = null;

function closeHighlights() {
  for (const item of highlights) item.open = false;
  preview = null;
}

for (const item of highlights) {
  const label = item.querySelector('summary');
  const tip = item.querySelector('.signal-tip');
  item.addEventListener('toggle', () => {
    item.classList.remove('tip-above');
    if (!item.open) return;
    const bounds = tip.getBoundingClientRect();
    const top = tip.offsetParent.getBoundingClientRect().top;
    if (bounds.bottom > window.innerHeight && top - bounds.height > header.offsetHeight) {
      item.classList.add('tip-above');
    }
  });

  function showPreview() {
    if (item.open) return;
    closeHighlights();
    item.open = true;
    preview = item;
  }

  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showPreview();
  });
  item.addEventListener('pointerleave', () => {
    if (preview === item && !label.matches(':focus-visible')) closeHighlights();
  });
  label.addEventListener('focus', () => {
    if (label.matches(':focus-visible')) showPreview();
  });
  label.addEventListener('blur', () => {
    if (item.open) closeHighlights();
  });
  label.addEventListener('click', event => {
    if (preview === item && event.detail > 0) {
      event.preventDefault();
      preview = null;
    }
  });
}

document.addEventListener('pointerdown', event => {
  if (document.querySelector('.signal[open]') && !event.target.closest('.signal[open]')) closeHighlights();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeHighlights();
});

// Lightweight pointer physics for the illustrated vinyl. The mixer never plays audio.
function installVinylPhysics() {
  const intro = document.querySelector('.mystery-intro');
  const trim = intro?.querySelector('.vinyl-trim');
  if (!trim || !heroArt || !motionToggle) return;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const discs = [...document.querySelectorAll('.vinyl-trim i, .hero-art .record')].map((el, i) => ({
    el, hanging: i < 2, direction: i % 2 ? -1 : 1, angle: 0, velocity: 0, grab: null
  }));
  const ornaments = discs.filter(d => d.hanging);
  const snow = document.createElement('canvas');
  snow.className = 'snow';
  snow.setAttribute('aria-hidden', 'true');
  intro.prepend(snow);
  const ctx = snow.getContext('2d');
  const flakes = [];
  let width, height, running = false, frame = 0, last = 0, drawn = 0;
  const visible = new Set();
  let breeze = null;

  function measure() {
    width = intro.clientWidth;
    height = intro.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    snow.width = Math.round(width * scale);
    snow.height = Math.round(height * scale);
    ctx?.setTransform(scale, 0, 0, scale, 0, 0);
    flakes.length = 0;
    const count = clamp(Math.round(width * height / 9500), 25, 130);
    for (let i = 0; i < count; i++) {
      const r = .7 + Math.random() * 1.7;
      flakes.push({ x: Math.random() * width, y: Math.random() * height,
        r, vx: 0, vy: 0, phase: Math.random() * 6.28 });
    }
    for (const d of ornaments) {
      const drop = d.el.offsetTop;
      d.length = drop + d.el.offsetWidth / 2;
      const gap = d.direction > 0 ? d.el.offsetLeft : trim.clientWidth - d.el.offsetLeft - d.el.offsetWidth;
      d.edge = Math.asin(clamp((gap - 4) / d.length, .12, .78));
      d.el.style.transformOrigin = '50% -' + drop + 'px';
    }
    wake();
  }

  function snowfall(dt, now) {
    ctx.clearRect(0, 0, width, height);
    for (const f of flakes) {
      if (breeze) {
        const dx = f.x - breeze.x, dy = f.y - breeze.y;
        const force = Math.max(0, 1 - Math.hypot(dx, dy) / 106);
        f.vx += (dx - dy * .4) * force * dt * 12;
        f.vy += (dy + dx * .4) * force * dt * 12;
      }
      f.vx *= Math.exp(-dt * 3);
      f.vy *= Math.exp(-dt * 3);
      f.x += (Math.sin(now * .0008 + f.phase) * 13 + f.vx) * dt;
      f.y += ((8 + f.r * 11) + f.vy) * dt;
      if (f.y > height + 4) { f.y = -3; f.x = Math.random() * width; }
      if (f.x < -4) f.x = width + 3;
      if (f.x > width + 4) f.x = -3;
      ctx.globalAlpha = (.25 + f.r * .21) * (.8 + .2 * Math.cos(now * .002 + f.phase));
      ctx.fillStyle = f.r > 2 ? '#ffdfa4' : '#e3fffa';
      ctx.beginPath();
      if (f.r > 2) {
        ctx.ellipse(f.x, f.y, f.r * 2, .85, 0, 0, Math.PI * 2);
        ctx.moveTo(f.x + .85, f.y);
        ctx.ellipse(f.x, f.y, .85, f.r * 2, 0, 0, Math.PI * 2);
      } else ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function wake() {
    if (running && !frame && !document.hidden && visible.size)
      frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!running || document.hidden || !visible.size) { last = 0; return; }
    const dt = Math.min(.04, (now - (last || now)) / 1000);
    last = now;
    const snowy = ctx && visible.has(intro);
    if (snowy && now - drawn >= 32) {
      snowfall(Math.min(.06, (now - drawn) / 1000), now);
      drawn = now;
    }
    let moving = false;
    for (const d of discs) {
      if (d.grab || (!d.velocity && (!d.hanging || !d.angle))) continue;
      if (d.hanging) {
        // A damped pendulum. Shorter strings swing faster.
        d.velocity -= (5300 / d.length) * Math.sin(d.angle) * dt;
        d.velocity *= Math.exp(-1.55 * dt);
        d.angle += d.velocity * dt;
        const limit = d.angle * d.direction > 0 ? d.edge : .88;
        if (Math.abs(d.angle) > limit) {
          d.angle = Math.sign(d.angle) * limit;
          d.velocity *= -.32;
        }
        if (Math.abs(d.angle) < .0015 && Math.abs(d.velocity) < .008) d.angle = d.velocity = 0;
      } else {
        // The base CSS spin resumes while the extra momentum decays.
        d.angle += d.velocity * dt;
        d.velocity *= Math.exp(-3.6 * dt);
        if (Math.abs(d.velocity) < .012) d.velocity = 0;
      }
      paint(d);
      moving = true;
    }
    if (snowy || moving) wake();
  }

  function paint(d) {
    d.el.style.rotate = d.angle + 'rad';
  }

  function flick(d, sign) {
    if (!running || d.grab) return;
    d.velocity = sign * (d.hanging ? 3.4 : 15);
    wake();
  }

  function release(d, e) {
    const g = d.grab;
    if (!g || (e && g.id !== e.pointerId)) return;
    d.grab = null;
    d.el.classList.remove('held');
    if (d.el.hasPointerCapture(g.id)) d.el.releasePointerCapture(g.id);
    if (e?.type !== 'pointerup' || e.timeStamp - g.time > 90) d.velocity = 0;
    if (e?.type === 'pointerup' && !g.moved) flick(d, d.direction);
    wake();
  }

  discs.forEach((d, i) => {
    const el = d.el;
    const label = d.hanging ? 'Swing the ' + (i ? 'right' : 'left') + ' record'
      : 'Scratch deck ' + (i === 2 ? 'A' : 'B');
    el.setAttribute('aria-label', label);
    el.setAttribute('role', 'button');
    el.title = label + ' · Drag, tap or use the arrow keys';
    el.addEventListener('keydown', e => {
      if (!running || !['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      flick(d, e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : d.direction);
    });
    el.addEventListener('click', e => { if (!e.detail) flick(d, d.direction); });
    el.addEventListener('pointerdown', e => {
      if (!running || e.button !== 0 || d.grab) return;
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      d.grab = { id: e.pointerId, cx, cy, startX: e.clientX, startY: e.clientY,
        angle: d.angle, time: e.timeStamp, polar: Math.atan2(e.clientY - cy, e.clientX - cx) };
      d.velocity = 0;
      el.setPointerCapture(e.pointerId);
      el.classList.add('held');
    });
    el.addEventListener('pointermove', e => {
      const g = d.grab;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.startX, dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < 3) return;
      g.moved = true;
      const prev = d.angle;
      if (d.hanging) {
        const angle = Math.asin(clamp(Math.sin(g.angle) - dx / d.length, -.76, .76));
        d.angle = d.direction * Math.min(angle * d.direction, d.edge);
      } else {
        const polar = Math.atan2(e.clientY - g.cy, e.clientX - g.cx);
        const step = polar - g.polar;
        if (Math.hypot(e.clientX - g.cx, e.clientY - g.cy) > 7)
          d.angle += Math.atan2(Math.sin(step), Math.cos(step));
        g.polar = polar;
      }
      const limit = d.hanging ? 3.5 : 20;
      d.velocity = clamp((d.angle - prev) * 1000 / Math.max(8, e.timeStamp - g.time), -limit, limit);
      g.time = e.timeStamp;
      paint(d);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(event, e => release(d, e));
  });

  intro.addEventListener('pointermove', e => {
    if (!running) return;
    const box = intro.getBoundingClientRect();
    breeze = { x: e.clientX - box.left, y: e.clientY - box.top };
  }, { passive: true });
  intro.addEventListener('pointerleave', () => { breeze = null; });
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    wake();
  });
  observer.observe(intro);
  observer.observe(heroArt);
  new ResizeObserver(measure).observe(intro);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) discs.forEach(d => release(d));
    else wake();
  });

  function syncMotion() {
    running = !heroArt.classList.contains('is-paused');
    intro.classList.toggle('vinyl-active', running);
    heroArt.classList.toggle('vinyl-active', running);
    for (const container of [trim, heroArt.querySelector('.mixer')])
      container.setAttribute('aria-hidden', String(!running));
    snow.hidden = !running;
    for (const d of discs) {
      d.el.tabIndex = running ? 0 : -1;
      if (!running) {
        release(d);
        d.velocity = 0;
        if (d.hanging) d.angle = 0;
        paint(d);
      }
    }
    if (running) {
      measure();
      for (const d of ornaments) flick(d, -d.direction * .58);
    }
  }
  new MutationObserver(syncMotion).observe(motionToggle, { attributes: true, attributeFilter: ['aria-pressed'] });
  syncMotion();
}
installVinylPhysics();
