// Keep the release page usable without JavaScript; this adds only subtle polish.
const header = document.querySelector('.site-header');
const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 12);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

const details = document.querySelectorAll('.faq-list details');
for (const item of details) {
  item.addEventListener('toggle', () => {
    if (item.open && !item.peeking) for (const other of details) if (other !== item) other.open = false;
  });
}
// A mouse over this one shows the answer; a click keeps it. Only the last in the list: one that opened higher up
// would push the next question out from under the pointer.
for (const item of document.querySelectorAll('.faq-list details[data-hover]')) {
  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !item.open) item.peeking = item.open = true;
  });
  item.addEventListener('pointerleave', () => {
    if (item.peeking) item.peeking = item.open = false;
  });
  item.querySelector('summary').addEventListener('click', event => {
    if (item.peeking && event.detail > 0) event.preventDefault();
    item.peeking = false;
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

// Physics for the things already drawn on the page. The mixer never plays audio, no wording is added, and with
// motion paused (or reduced motion asked for) the page is the still version from the HTML and CSS.
// Left alone on purpose: the downloads, the library notice and the dedication.
function installPhysics() {
  const intro = document.querySelector('.mystery-intro');
  const trim = intro?.querySelector('.vinyl-trim');
  const title = intro?.querySelector('.mystery-title');
  if (!trim || !title || !heroArt || !motionToggle) return;

  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const near = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  const rand = (min, max) => min + Math.random() * (max - min);
  const one = (root, selector) => root.querySelector(selector);

  let running = false, frame = 0, last = 0;
  const scenes = [];

  function layer(name, parent, before) {
    const el = document.createElement('canvas');
    el.className = name;
    el.setAttribute('aria-hidden', 'true');
    before ? parent.prepend(el) : parent.append(el);
    return { el, ctx: el.getContext('2d'), scale: 1, size(w, h) {
      this.scale = Math.min(window.devicePixelRatio || 1, 1.5);
      el.width = Math.round(w * this.scale);
      el.height = Math.round(h * this.scale);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      this.w = w; this.h = h;
    } };
  }

  // One pointer helper for everything that can be held. move() gets the pointer's own speed in px/s.
  function holdable(el, { down, move, up, can = () => true }) {
    let held = null;
    el.addEventListener('pointerdown', e => {
      if (!running || held || e.button !== 0 || !can(e)) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY,
        time: e.timeStamp, vx: 0, vy: 0, moved: false };
      el.setPointerCapture(e.pointerId);
      el.classList.add('held');
      down(held);
      wake();
    });
    el.addEventListener('pointermove', e => {
      if (!held || held.id !== e.pointerId) return;
      if (!held.moved && Math.hypot(e.clientX - held.startX, e.clientY - held.startY) < 3) return;
      held.moved = true;
      const dt = Math.max(4, e.timeStamp - held.time) / 1000, mix = Math.min(1, dt * 28);
      held.dx = e.clientX - held.x; held.dy = e.clientY - held.y; held.dt = dt;
      held.vx += (held.dx / dt - held.vx) * mix;
      held.vy += (held.dy / dt - held.vy) * mix;
      held.x = e.clientX; held.y = e.clientY; held.time = e.timeStamp;
      move(held);
      wake();
    });
    const release = e => {
      if (!held || (e && held.id !== e.pointerId)) return;
      const h = held;
      held = null;
      el.classList.remove('held');
      if (el.hasPointerCapture(h.id)) el.releasePointerCapture(h.id);
      if (!e || e.type !== 'pointerup' || e.timeStamp - h.time > 90) h.vx = h.vy = 0;
      up(h, e?.type === 'pointerup' && !h.moved);
      wake();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, release);
    return { release: () => release(), get held() { return held; } };
  }

  // ---------------------------------------------------------------- the air: a fluid, solved on the graphics card
  // Lit smoke behind the headline. The letters are solid to it, so it curls around them. The pointer, the records
  // and the bulbs stir it, and it carries the snow and rocks the wire in return. No WebGL 2, no smoke: the rest works.
  const air = (() => {
    const still = { ok: false, at: (x, y, out) => { out[0] = out[1] = 0; return out; }, size() {}, walls() {}, push() {}, step() {}, clear() {} };
    const el = document.createElement('canvas');
    el.className = 'air';
    el.setAttribute('aria-hidden', 'true');
    const gl = el.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return still;
    intro.prepend(el);

    const MOST = 12, COLS = 48, ROWS = 28, TOP = 1500;
    const VERTEX = `#version 300 es
      out vec2 uv;
      void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0, 1); }`;
    const HEAD = `#version 300 es
      precision highp float; precision highp sampler2D;
      in vec2 uv; out vec4 o; uniform vec2 px, box; uniform float dt; uniform sampler2D a, b, c;
      #define L (uv - vec2(px.x, 0))
      #define R (uv + vec2(px.x, 0))
      #define T (uv - vec2(0, px.y))
      #define B (uv + vec2(0, px.y))
      `;
    const SHADERS = {
      // Everything rides the flow: look back along it and take what was there. a = flow, b = what is carried.
      carry: 'uniform float fade; void main() { o = texture(b, uv - dt * texture(a, uv).xy / box) * exp(-dt * fade); }',
      // Strokes: a soft line from p.xy to p.zw, with v as its push or its colour.
      stroke: `uniform vec4 p[${MOST}], v[${MOST}]; uniform int n; void main() { vec4 s = texture(a, uv); vec2 at = uv * box;
        for (int i = 0; i < n; i++) { vec2 d = p[i].zw - p[i].xy, q = at - p[i].xy;
          q -= d * clamp(dot(q, d) / max(dot(d, d), .001), 0., 1.); s.rgb += v[i].rgb * exp(-dot(q, q) / (v[i].w * v[i].w)); } o = s; }`,
      curl: 'void main() { o = vec4(.5 * (texture(a, R).y - texture(a, L).y - texture(a, B).x + texture(a, T).x)); }',
      // Whirls are kept alive (a grid of this size would smear them out), and the smoke is warm, so it rises.
      whirl: `void main() { float w = texture(b, uv).x;
        vec2 g = vec2(abs(texture(b, R).x) - abs(texture(b, L).x), abs(texture(b, B).x) - abs(texture(b, T).x));
        g /= length(g) + .01; vec2 f = vec2(g.y, -g.x) * w * 11.; f.y -= dot(texture(c, uv).rgb, vec3(.33)) * 95.;
        o = vec4(clamp(texture(a, uv).xy + f * dt, -${TOP}., ${TOP}.), 0, 1); }`,
      split: 'void main() { o = vec4(.5 * (texture(a, R).x - texture(a, L).x + texture(a, B).y - texture(a, T).y)); }',
      press: 'void main() { o = vec4((texture(a, L).x + texture(a, R).x + texture(a, T).x + texture(a, B).x - texture(b, uv).x) * .25); }',
      // Take the pressure out so nothing piles up. c holds the letters: no flow through those.
      free: `void main() { vec2 v = texture(a, uv).xy - .5 * vec2(texture(b, R).x - texture(b, L).x, texture(b, B).x - texture(b, T).x);
        o = vec4(v * (1. - texture(c, uv).a), 0, 1); }`,
      copy: 'uniform float fade; void main() { o = texture(a, uv) * fade; }',
      // A small picture of the flow for the snow and the wire, with the slow speeds kept fine.
      tell: `void main() { vec2 v = texture(a, uv).xy / ${TOP}.; o = vec4(sign(v) * sqrt(min(abs(v), 1.)) * .5 + .5, 0, 1); }`,
      show: `void main() { vec2 q = vec2(uv.x, 1. - uv.y), e = px * 1.5; vec3 k = texture(a, q).rgb;
        float x = dot(texture(a, q + vec2(e.x, 0)).rgb - texture(a, q - vec2(e.x, 0)).rgb, vec3(1)), y = dot(texture(a, q + vec2(0, e.y)).rgb - texture(a, q - vec2(0, e.y)).rgb, vec3(1));
        vec3 m = normalize(vec3(-x, -y, .32)); k *= .74 + .5 * clamp(dot(m, normalize(vec3(-.4, -.7, .6))), 0., 1.);
        k = 1. - exp(-k * 1.25); k += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
        k = max(k, 0.) * .72; o = vec4(k, max(k.r, max(k.g, k.b)) * .45); }` // little alpha: light adds to the page behind it
    };
    let programs = null, flow, smoke, press, scratch, curl, small, wall, pack, waiting = null, w = 0, h = 0, cell = 0, big = 0, due = 0, lost = false;
    let glyphs = null;
    const seen = new Uint8Array(COLS * ROWS * 4), field = new Float32Array(COLS * ROWS * 2), queue = [];

    function build() {
      const shader = (type, text) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, text);
        gl.compileShader(s);
        return s;
      };
      const vertex = shader(gl.VERTEX_SHADER, VERTEX), made = {};
      for (const [name, text] of Object.entries(SHADERS)) {
        const p = gl.createProgram();
        gl.attachShader(p, vertex);
        gl.attachShader(p, shader(gl.FRAGMENT_SHADER, HEAD + text));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('air:', name, gl.getProgramInfoLog(p)); return false; }
        const at = {};
        for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
          const id = gl.getActiveUniform(p, i).name.replace('[0]', '');
          at[id] = gl.getUniformLocation(p, id);
        }
        gl.useProgram(p);
        ['a', 'b', 'c'].forEach((id, i) => gl.uniform1i(at[id] ?? null, i));
        made[name] = { p, at };
      }
      gl.bindVertexArray(gl.createVertexArray());
      programs = made;
      return true;
    }
    function sheet(tw, th, inner, format, type, filter) {
      const tex = gl.createTexture(), fbo = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, tw, th, 0, format, type, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, tw, th);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fbo, w: tw, h: th };
    }
    const half = (tw, th) => sheet(tw, th, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    const twin = (tw, th) => { const t = { on: half(tw, th), off: half(tw, th), swap() { [t.on, t.off] = [t.off, t.on]; } }; return t; };
    const drop = s => { if (s?.swap) { drop(s.on); drop(s.off); } else if (s) { gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fbo); } };

    function run(name, to, inputs, set) {
      const { p, at } = programs[name];
      gl.useProgram(p);
      inputs.forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, s.tex); });
      gl.uniform2f(at.px ?? null, 1 / inputs[0].w, 1 / inputs[0].h);
      gl.uniform2f(at.box ?? null, w, h);
      set?.(at);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null);
      gl.viewport(0, 0, to ? to.w : el.width, to ? to.h : el.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function paint(target, key) {
      const p = new Float32Array(MOST * 4), v = new Float32Array(MOST * 4);
      const some = queue.filter(s => s[key]).slice(0, MOST);
      if (!some.length) return;
      some.forEach((s, i) => { p.set([s.x0, s.y0, s.x1, s.y1], i * 4); v.set([...s[key], s.r], i * 4); });
      run('stroke', target.off, [target.on], at => { gl.uniform4fv(at.p, p); gl.uniform4fv(at.v, v); gl.uniform1i(at.n, some.length); });
      target.swap();
    }
    function listen() {
      if (waiting) {
        const state = gl.clientWaitSync(waiting, 0, 0);
        if (state === gl.TIMEOUT_EXPIRED) return;
        if (state !== gl.WAIT_FAILED) {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, seen);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        }
        gl.deleteSync(waiting);
        waiting = null;
        for (let i = 0; i < COLS * ROWS; i++) for (let k = 0; k < 2; k++) {
          const s = seen[i * 4 + k] / 127.5 - 1;
          field[i * 2 + k] = Math.abs(s) < .012 ? 0 : s * Math.abs(s) * TOP;
        }
      }
      run('tell', small, [flow.on]);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, seen.length, gl.STREAM_READ); // a fresh one, so nothing waits for the last
      gl.readPixels(0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      waiting = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
    function raise() {
      // The letters, drawn at the size of the flow's own grid.
      if (!wall || !glyphs) return;
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = wall.w; c.height = wall.h;
      g.scale(c.width / w, c.height / h);
      g.font = glyphs.font;
      for (const t of glyphs.list) g.fillText(t.text, t.x, t.y);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, wall.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    el.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; waiting = null; field.fill(0); });
    el.addEventListener('webglcontextrestored', () => { lost = !build(); if (!lost && w) { const was = [w, h]; w = 0; api.size(...was); raise(); } });
    if (!build()) { el.remove(); return still; }

    const api = {
      ok: true,
      size(nw, nh) {
        if (lost || (nw === w && nh === h)) return;
        w = nw; h = nh;
        for (const s of [flow, smoke, press, scratch, curl, small, wall]) drop(s);
        if (waiting) { gl.deleteSync(waiting); waiting = null; }
        const touch = matchMedia('(pointer: coarse)').matches;
        cell = Math.max(w / (touch ? 120 : 256), h / (touch ? 200 : 150), 3);
        const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
        big = touch ? 2 : 3;
        flow = twin(cols, rows); press = twin(cols, rows); scratch = half(cols, rows); curl = half(cols, rows);
        smoke = twin(cols * big, rows * big);
        small = sheet(COLS, ROWS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
        wall = sheet(cols, rows, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
        pack ??= gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, seen.length, gl.STREAM_READ);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        el.width = cols * big; el.height = rows * big;
        field.fill(0);
      },
      walls(list, font) { glyphs = { list, font }; if (!lost) raise(); },
      // A stroke through the air: from, to, how wide, how hard (px/s) and in what colour (either may be left out).
      push(x0, y0, x1, y1, r, force, colour) { if (!lost && w && queue.length < 40) queue.push({ x0, y0, x1, y1, r, force, colour }); },
      at(x, y, out) {
        const i = clamp(Math.floor(x / w * COLS), 0, COLS - 1), j = clamp(Math.floor(y / h * ROWS), 0, ROWS - 1), k = (j * COLS + i) * 2;
        out[0] = field[k] || 0; out[1] = field[k + 1] || 0;
        return out;
      },
      step(time) {
        // Sixty steps a second are plenty, whatever the screen runs at.
        if (lost || !w || (due += time) < .0145) return;
        const dt = Math.min(due, .033);
        due = 0;
        gl.disable(gl.BLEND);
        const tick = at => gl.uniform1f(at.dt ?? null, dt), fade = f => at => { tick(at); gl.uniform1f(at.fade, f); };
        paint(flow, 'force');
        paint(smoke, 'colour');
        queue.splice(0, MOST);
        run('curl', curl, [flow.on]);
        run('whirl', flow.off, [flow.on, curl, smoke.on], tick); flow.swap();
        run('split', scratch, [flow.on]);
        run('copy', press.off, [press.on], at => gl.uniform1f(at.fade, .8)); press.swap();
        for (let i = 0; i < 18; i++) { run('press', press.off, [press.on, scratch]); press.swap(); }
        run('free', flow.off, [flow.on, press.on, wall]); flow.swap();
        run('carry', flow.off, [flow.on, flow.on], fade(.55)); flow.swap();
        run('carry', smoke.off, [flow.on, smoke.on], fade(.5)); smoke.swap();
        run('show', null, [smoke.on]);
        listen();
      },
      clear() {
        queue.length = 0;
        field.fill(0);
        if (lost || !w) return;
        gl.clearColor(0, 0, 0, 0);
        for (const s of [flow.on, flow.off, press.on, press.off, smoke.on, smoke.off, null]) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, s && s.fbo);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
      }
    };
    return api;
  })();

  // ---------------------------------------------------------------- the intro: wire, bulbs, records and snow
  const sky = (() => {
    const back = layer('snow', intro, true); // the flakes, and the wire over them: one layer, as every layer costs the browser
    const front = layer('snowcap', intro, false);
    let width = 0, height = 0, clock = 0, wind = 0, pointer = null;
    const breeze = [0, 0];
    const GLOW = ['#ff4167', '#ffb22e', '#19f5bc', '#7da6ff', '#c18aff'].map(c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 1.6));
    const tint = (colour, k) => colour.map(v => v * k);
    // What stirs the smoke: the records as they move, and two slow draughts so it is never quite still.
    function stir(dt) {
      if (!air.ok) return;
      records.forEach((r, i) => {
        if (r.state === 'gone') { r.wasX = undefined; return; }
        const hung = r.state === 'hang', long = r.length + r.ext;
        const x = hung ? r.homeX - Math.sin(r.angle) * long : r.x, y = hung ? Math.cos(r.angle) * long : r.y;
        if (r.wasX !== undefined) {
          const vx = clamp((x - r.wasX) / dt, -1100, 1100), vy = clamp((y - r.wasY) / dt, -1100, 1100), speed = Math.hypot(vx, vy);
          if (speed > 14) air.push(r.wasX, r.wasY, x, y, r.radius * .8, [vx * .22, vy * .22, 0], tint(GLOW[i ? 2 : 0], Math.min(1.7, .25 + speed / 420) * dt * 2.6));
        }
        r.wasX = x; r.wasY = y;
      });
      for (let i = 0; i < 2; i++) {
        const t = clock * (i ? .31 : .37) + i * 2.4, x = width * (i ? .8 : .2) + Math.sin(t) * width * .15, y = height * (.7 + .16 * Math.sin(t * 1.7));
        air.push(x, y, x, y, Math.min(width, height) * .1, [Math.cos(t * 1.3) * 190 * dt * 5, -120 * dt * 5, 0], tint(GLOW[Math.floor(clock / 7 + i * 2) % 5], dt * .42));
      }
      for (const n of nodes) { air.at(n.x, n.y + 10, breeze); n.ax = breeze[0] * 3.4; n.ay = breeze[1] * 2.2; }
    }

    // The wire: a chain of points held up every SPAN pixels, with a bulb on every second point.
    const SPAN = 428, LINKS = 16, STEP = 1 / 120;
    const COLOURS = ['#ff4167', '#ffb22e', '#19f5bc', '#7da6ff', '#ff486e', '#ffbf46', '#2effc8', '#c18aff'];
    let nodes = [], bulbs = [], sprites = [], small = 1, link = 0;

    function drawBulb(colour) {
      const c = document.createElement('canvas'), s = front.scale || 1, size = 68;
      c.width = c.height = size * s;
      const g = c.getContext('2d');
      g.scale(s, s);
      g.translate(size / 2, size / 2 - 14);
      const halo = g.createRadialGradient(0, 14, 0, 0, 14, 31);
      halo.addColorStop(0, colour + 'b3');
      halo.addColorStop(.36, colour + '3d');
      halo.addColorStop(1, colour + '00');
      g.fillStyle = halo;
      g.fillRect(-34, -20, 68, 68);
      return c;
    }
    const GLASS = new Path2D('M-4 7h8v2c5 11-4 16-4 16s-9-5-4-16Z');

    function hangWire() {
      small = window.innerWidth <= 850 ? .78 : 1;
      const spans = Math.ceil(width / 2 / SPAN) * 2, start = width / 2 - spans / 2 * SPAN;
      const sag = 48.5 * small;
      link = (SPAN + 8 * sag * sag / (3 * SPAN)) / LINKS;
      nodes = []; bulbs = [];
      for (let i = 0; i <= spans * LINKS; i++) {
        const t = (i % LINKS) / LINKS, x = start + i * SPAN / LINKS, y = 4 * sag * t * (1 - t);
        nodes.push({ x, y, px: x, py: y, fixed: i % LINKS === 0 });
        if (i % 2) bulbs.push({ node: i, colour: ((i % LINKS) - 1) / 2, angle: 0, spin: 0, heat: 0, on: true, vx: 0, snow: 0, pace: rand(.02, .05), bear: rand(0, 45) });
      }
      sprites = COLOURS.map(drawBulb);
      for (let i = 0; i < 160; i++) wireStep(0);
      for (const n of nodes) { n.px = n.x; n.py = n.y; }
      for (const b of bulbs) { b.vx = 0; b.angle = b.spin = b.heat = 0; }
    }

    function wireStep(gust) {
      for (const n of nodes) {
        if (n.fixed) continue;
        const vx = (n.x - n.px) * .991, vy = (n.y - n.py) * .991;
        n.px = n.x; n.py = n.y;
        n.x += vx + (gust + (n.ax || 0)) * STEP * STEP;
        n.y += vy + (1100 + (n.ay || 0)) * STEP * STEP;
      }
      for (let pass = 0; pass < 9; pass++) for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1], b = nodes[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const pull = (d - link) / d * (a.fixed || b.fixed ? 1 : .5);
        if (!a.fixed) { a.x += dx * pull; a.y += dy * pull; }
        if (!b.fixed) { b.x -= dx * pull; b.y -= dy * pull; }
      }
      // Each bulb hangs from its point, so a tug on the wire reaches it late, as it should.
      for (const b of bulbs) {
        const n = nodes[b.node], l = nodes[b.node - 1], r = nodes[b.node + 1];
        const vx = (n.x - n.px) / STEP, rest = Math.atan2(r.y - l.y, r.x - l.x) * .5;
        b.spin += (-150 * Math.sin(b.angle - rest) - 2.6 * b.spin) * STEP + (vx - b.vx) * .045;
        b.vx = vx;
        b.spin = clamp(b.spin, -26, 26);
        b.angle += b.spin * STEP;
        b.heat = Math.max(0, b.heat - STEP * .9);
        const speed = Math.hypot(vx, (n.y - n.py) / STEP);
        if (speed > 60) b.heat = Math.min(1, b.heat + speed * STEP * .012);
      }
    }

    function strum(x, y, vx, vy) {
      const speed = Math.hypot(vx, vy);
      if (speed < 30) return;
      const kick = clamp(speed, 0, 1500) / speed * STEP * .34;
      for (const n of nodes) {
        if (n.fixed) continue;
        const force = 1 - Math.hypot(n.x - x, n.y + 8 - y) / 44;
        if (force > 0) { n.px -= vx * kick * force; n.py -= vy * kick * force; }
      }
    }

    function drawWire(now) {
      const g = back.ctx;
      g.globalAlpha = 1;
      g.beginPath();
      nodes.forEach((n, i) => i ? g.lineTo(n.x, n.y) : g.moveTo(n.x, n.y));
      g.strokeStyle = '#638684';
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      for (const b of bulbs) if (b.snow > .3) for (const [i, k] of [[b.node - 1, b.node], [b.node, b.node + 1]]) {
        g.moveTo(nodes[i].x, nodes[i].y - 1.6);
        g.lineTo(nodes[k].x, nodes[k].y - 1.6);
      }
      g.strokeStyle = '#d9ebfac0';
      g.lineWidth = 1.7;
      g.stroke();
      for (const b of bulbs) {
        const n = nodes[b.node];
        const flicker = b.blink > now ? (Math.sin(now * .09) > 0 ? 1 : .1) : b.on ? 1 : 0;
        g.save();
        g.translate(n.x, n.y);
        g.rotate(b.angle);
        g.scale(1, small);
        if (flicker) {
          const size = 68 * (1 + b.heat * .5);
          g.globalAlpha = flicker * Math.min(1, .86 + b.heat);
          g.drawImage(sprites[b.colour], -size / 2, 14 - size / 2, size, size);
          if (b.heat > .15) { g.globalAlpha = b.heat * .8; g.drawImage(sprites[b.colour], -34, -20, 68, 68); }
        }
        g.globalAlpha = 1;
        g.fillStyle = '#24383a';
        g.strokeStyle = '#678283';
        g.lineWidth = 1;
        g.fillRect(-3, -1, 6, 8);
        g.strokeRect(-3, -1, 6, 8);
        if (b.snow > .08) {
          g.fillStyle = '#e4f3ff';
          g.beginPath();
          g.ellipse(0, -.5, 3.6 + b.snow * 1.6, .8 + b.snow * 4, 0, TAU / 2, TAU);
          g.fill();
        }
        g.fillStyle = flicker > .5 ? COLOURS[b.colour] : '#2b3640';
        g.fill(GLASS);
        g.fillStyle = flicker > .5 ? '#fffbdd' : '#5d6b75';
        g.beginPath();
        g.ellipse(-1, 14, 1.8, 5.5, 0, 0, TAU);
        g.fill();
        g.restore();
      }
    }

    // Ledges: the real top edge of every letter, read back from the headline as the browser set it.
    const BIN = 2;
    let ledges = [], reach = null, floor = null;
    function ledge(x0, count, bottom, depth) {
      return { x0, count, bottom, depth, top: new Float32Array(count).fill(Infinity),
        cap: new Float32Array(count), most: new Float32Array(count), snow: new Float32Array(count), parts: [] };
    }
    function finish(l) {
      // Snow rounds off towards an edge and slips off anything steep.
      let run = 0;
      const edge = new Float32Array(l.count);
      const joined = (a, b) => l.top[a] < Infinity && l.top[b] < Infinity && Math.abs(l.top[a] - l.top[b]) < 5;
      for (let i = 0; i < l.count; i++) { run = i && joined(i, i - 1) ? run + BIN : 0; edge[i] = run; }
      run = 0;
      for (let i = l.count - 1; i >= 0; i--) {
        run = i < l.count - 1 && joined(i, i + 1) ? run + BIN : 0;
        const slope = Math.abs((l.top[Math.min(l.count - 1, i + 2)] || 0) - (l.top[Math.max(0, i - 2)] || 0)) / (4 * BIN);
        const flat = Number.isFinite(slope) ? clamp(1.25 - slope, 0, 1) : .6;
        l.cap[i] = l.top[i] < Infinity ? Math.min(l.depth, .8 + Math.sqrt(Math.min(edge[i], run)) * 2.4) * flat : 0;
        l.snow[i] = l.cap[i] * (.14 + .08 * Math.sin(i * .045) + .05 * Math.sin(i * .21));
      }
      // Each unbroken stretch carries its own load. It can only slip off an end that has no wall beside it.
      l.parts = [];
      for (let i = 0; i < l.count; i++) {
        if (!l.cap[i]) continue;
        const from = i;
        while (i + 1 < l.count && l.cap[i + 1] && joined(i, i + 1)) i++;
        const part = { from, to: i + 1, hold: rand(1.02, 1.28), thin: (i - from) * BIN < l.depth * 1.6, bear: 0, ways: [] };
        part.bear = patience(part);
        if (!(l.top[from - 1] < l.top[from] - 4)) part.ways.push(-1);
        if (!(l.top[i + 1] < l.top[i] - 4)) part.ways.push(1);
        if (i - from > 3) l.parts.push(part);
        // Here and there it is nearly too much already.
        for (let j = from; j <= i; j++) l.most[j] = l.cap[j] * (part.ways.length ? 1.35 : 1);
      }
      ledges.push(l);
    }
    function readLedges() {
      ledges = []; slabs = []; lumps = [];
      const box = intro.getBoundingClientRect(), style = getComputedStyle(title), size = parseFloat(style.fontSize);
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      pen.font = font;
      const rise = pen.measureText('x').fontBoundingBoxAscent || size * .905;
      const glyphs = [];
      const rows = new Map(), range = document.createRange();
      const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) for (let i = 0; i < walk.currentNode.length; i++) {
        const text = walk.currentNode.data[i];
        if (!text.trim()) continue;
        range.setStart(walk.currentNode, i);
        range.setEnd(walk.currentNode, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const key = Math.round(r.top);
        if (!rows.has(key)) rows.set(key, []);
        rows.get(key).push({ text, x: r.left - box.left, y: r.top - box.top });
        glyphs.push({ text, x: r.left - box.left, y: r.top - box.top + rise });
      }
      for (const row of rows.values()) {
        const x0 = Math.floor(row[0].x) - 4, w = Math.ceil(row.at(-1).x + size - x0), h = Math.ceil(size * 1.3);
        pen.canvas.width = w; pen.canvas.height = h;
        pen.font = font;
        for (const c of row) pen.fillText(c.text, c.x - x0, rise);
        const data = pen.getImageData(0, 0, w, h).data;
        const l = ledge(x0, Math.floor(w / BIN), row[0].y + rise, clamp(size * (size < 60 ? .1 : .125), 3, 16));
        for (let i = 0; i < l.count; i++) for (let y = 0; y < h; y++)
          if (data[(y * w + i * BIN) * 4 + 3] > 120) { l.top[i] = row[0].y + y; break; }
        finish(l);
      }
      air.walls(glyphs, font);
      const action = one(intro, '.mystery-action')?.getBoundingClientRect();
      if (action) {
        const l = ledge(action.left - box.left + 5, Math.floor((action.width - 10) / BIN), action.bottom - box.top, 8);
        l.top.fill(action.top - box.top + 1);
        finish(l);
      }
      reach = { top: Math.min(...ledges.map(l => l.bottom)) - size * 1.25, left: Math.min(...ledges.map(l => l.x0)),
        right: Math.max(...ledges.map(l => l.x0 + l.count * BIN)) };
      // A few heaps are nearly too much already, so nobody waits a minute to see one go.
      const ripe = ledges.flatMap(l => l.parts.filter(part => part.ways.length && !part.thin).map(part => [l, part]));
      for (let k = 0; k < 5 && ripe.length; k++) {
        const [l, part] = ripe.splice(Math.floor(Math.random() * ripe.length), 1)[0], full = 1 - k * .08;
        for (let i = part.from; i < part.to; i++) l.snow[i] = l.cap[i] * full;
        part.hold = 1.04; part.bear = k * 4 + rand(0, 3);
      }
      // The bank along the bottom, where every flake that misses the rest comes down.
      floor = ledge(0, Math.ceil(width / BIN) + 1, height, clamp(width * .02, 15, 30));
      floor.top.fill(height);
      for (let i = 0; i < floor.count; i++) {
        floor.cap[i] = floor.depth * (.62 + .24 * Math.sin(i * .013 + 1) + .14 * Math.sin(i * .041));
        floor.most[i] = floor.cap[i] * 1.2;
        floor.snow[i] = floor.cap[i] * .15;
      }
      ledges.push(floor);
    }
    // What lies still fills up by itself in under a minute; what lands on it shows at once.
    function pile(l, at, size, spread) {
      for (let j = Math.max(0, at - spread); j <= Math.min(l.count - 1, at + spread); j++)
        l.snow[j] = Math.min(l.most[j], l.snow[j] + size * (1 - Math.abs(j - at) / (spread + 1)));
    }
    // Too much of it and the stretch lets go: it creeps, then runs, and goes over the end in lumps.
    let slabs = [], lumps = [];
    const LIP = 7;
    // How long a heap sits there overloaded. A narrow stem holds on longest.
    const patience = part => part.thin ? rand(70, 280) : rand(8, 120);
    function load(l, part) {
      let snow = 0, cap = 0;
      for (let i = part.from; i < part.to; i++) { snow += l.snow[i]; cap += l.cap[i]; }
      return snow / cap;
    }
    function slip(l, part) {
      if (!part.ways.length || slabs.length > 9) return;
      const drop = l.top[part.to - 1] - l.top[part.from]; // the lower end wins, if there is one
      let way = Math.abs(drop) > 4 ? Math.sign(drop) : Math.random() < .5 ? 1 : -1;
      if (!part.ways.includes(way)) way = part.ways[0];
      const all = part.to - part.from, take = all > 44 ? Math.round(rand(22, 40)) : all;
      const from = way > 0 ? part.to - take : part.from, h = new Float32Array(take);
      let bulk = 0;
      for (let k = 0; k < take; k++) { h[k] = l.snow[from + k] * .92; l.snow[from + k] *= .08; bulk += h[k] * BIN; }
      slabs.push({ l, from, way, h, edge: way > 0 ? part.to - 1 : part.from, lost: 0, at: 0, v: 3, mass: 0, bite: Math.max(12, bulk / rand(3, 6)) });
      part.hold = rand(1.02, 1.28);
      part.bear = patience(part);
    }
    function lump(x, y, vx, vy, r, skip) {
      if (lumps.length < 70 && r > .9) lumps.push({ x, y, vx, vy, r, skip, turn: rand(0, TAU), spin: rand(-5, 5) });
    }
    function slideStep(dt) {
      slabs = slabs.filter(s => {
        s.v = Math.min(230, s.v + (14 + s.at * 14) * dt);
        s.at += s.v * dt;
        const n = s.h.length;
        while (s.lost < n) {
          const k = s.way > 0 ? n - 1 - s.lost : s.lost;
          if (s.way * (s.from + k - s.edge) * BIN + s.at < LIP) break;
          s.mass += s.h[k] * BIN;
          s.lost++;
          if (s.mass > s.bite || s.lost === n) {
            const size = Math.sqrt(s.mass / Math.PI);
            lump(s.l.x0 + s.edge * BIN + s.way * LIP, s.l.top[s.edge] - size * .3, s.way * Math.min(s.v, 80) * rand(.4, .9), rand(10, 45), clamp(size, 1, 8), s.l);
            s.mass = 0;
          }
        }
        return s.lost < n;
      });
      const falling = lumps;
      lumps = [];
      for (const p of falling) {
        p.vy += 640 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
        if (Math.random() < dt * 9) puff(p.x, p.y - p.r, p.vx * .3 + rand(-14, 14), p.vy * .4, rand(.6, 1.3));
        const on = p.vy > 0 && ledges.find(l => {
          const i = Math.floor((p.x - l.x0) / BIN);
          if (l === p.skip || i < 0 || i >= l.count || l.top[i] === Infinity) return false;
          const deep = p.y + p.r * .4 - l.top[i] + l.snow[i];
          return deep > 0 && deep < 30;
        });
        if (!on) { if (p.y < height + 12) lumps.push(p); continue; }
        // It bursts where it lands, adds its weight there, and what is left goes on down.
        const spot = Math.floor((p.x - on.x0) / BIN), under = on.parts.find(part => spot >= part.from && spot < part.to);
        pile(on, spot, p.r * .4, 6);
        if (under) under.bear -= p.r * 3;
        for (let k = 0; k < 2 + p.r; k++) puff(p.x + rand(-p.r, p.r), p.y - p.r * .5, rand(-85, 85), rand(-120, -15), rand(.7, 1.8));
        if (on !== floor && p.r > 2.6) lump(p.x, p.y - 1, rand(-55, 55), rand(-70, -20), p.r * .62, on);
      }
    }
    function drawSlides(g) {
      g.fillStyle = '#e4f3ff';
      for (const s of slabs) {
        const n = s.h.length, a = s.way > 0 ? 0 : s.lost, b = s.way > 0 ? n - s.lost : n;
        if (b - a < 2) continue;
        const base = k => {
          const over = s.way * (s.from + k - s.edge) * BIN + s.at;
          return over > 0 ? s.l.top[s.edge] + over * over * .07 : s.l.top[clamp(Math.round(s.from + k + s.way * s.at / BIN), 0, s.l.count - 1)];
        };
        const x = k => s.l.x0 + (s.from + k) * BIN + s.way * s.at;
        g.beginPath();
        g.moveTo(x(a) - 1, base(a) + .8);
        for (let k = a; k < b; k++) g.lineTo(x(k), base(k) - (s.h[Math.max(a, k - 1)] + s.h[k] * 2 + s.h[Math.min(b - 1, k + 1)]) / 4);
        g.lineTo(x(b - 1) + 1, base(b - 1) + .8);
        for (let k = b - 1; k >= a; k--) g.lineTo(x(k), base(k) + .8);
        g.closePath();
        g.fill();
      }
      for (const p of lumps) {
        g.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = p.turn + k * 2.1, d = p.r * .42, q = p.r * (.8 - k * .13), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
          g.moveTo(x + q, y);
          g.arc(x, y, q, 0, TAU);
        }
        g.fill();
      }
    }
    // Knock the page or a letter hard enough and whatever is close to going goes.
    function loosen(share, near) {
      for (const l of ledges) for (const part of l.parts)
        if (load(l, part) > share && near(l.x0 + (part.from + part.to) / 2 * BIN, l.top[part.from])) slip(l, part);
    }
    const centre = r => { const long = r.length + r.ext;
      return r.state === 'hang' ? { x: r.homeX - Math.sin(r.angle) * long, y: Math.cos(r.angle) * long } : r; };
    function settle(dt) {
      for (const l of ledges) {
        for (let i = 0; i < l.count; i++)
          if (l.snow[i] < l.most[i]) l.snow[i] = Math.min(l.most[i], l.snow[i] + l.cap[i] * dt * (.018 + .008 * Math.sin(i * .083)));
        for (const part of l.parts) if (load(l, part) > part.hold && (part.bear -= dt) < 0) slip(l, part);
      }
      for (const r of records) {
        if (r.state === 'gone') { r.snow = 0; continue; }
        if (r.state === 'hang' && !r.hold.held && Math.abs(r.spin) < .9 && Math.abs(r.extV) < 120) {
          r.snow = Math.min(1, r.snow + dt / 40);
          if (!r.slipV) { if (r.snow === 1 && (r.bear -= dt) < 0) r.slipV = .05 * (Math.sign(r.angle) || r.side); continue; }
          // The whole cap goes round the rim, then drops off the side. The record springs up without it.
          r.slipV += (r.slip * 14 + Math.sign(r.slipV) * .1) * dt;
          r.slip += r.slipV * dt;
          if (Math.abs(r.slip) < .8) continue;
          const at = centre(r), way = Math.sign(r.slip);
          for (let k = 0; k < 6; k++) {
            const a = r.slip + way * (k * .17 - .3);
            lump(at.x + Math.sin(a) * (r.radius + 3), at.y - Math.cos(a) * (r.radius + 3), way * rand(10, 45), rand(10, 60), r.radius * rand(.08, .16), null);
          }
          r.snow = r.slip = r.slipV = 0; r.bear = rand(3, 20); r.extV -= 55; r.spin += way * .25;
          continue;
        }
        const off = r.snow * Math.min(1, dt * 5), at = centre(r);
        r.snow -= off;
        r.slip = r.slipV = 0;
        if (Math.random() < off * r.radius * .7) { const a = rand(-.9, .9);
          puff(at.x + Math.sin(a) * r.radius, at.y - Math.cos(a) * r.radius - 3, (r.state === 'hang' ? -r.spin * r.length * .5 : r.vx * .4) + rand(-30, 30), rand(-50, 10)); }
      }
      for (const b of bulbs) {
        if (b.heat < .2 && Math.abs(b.spin) < 5) {
          b.snow = Math.min(1, b.snow + dt * b.pace);
          if (b.snow === 1 && (b.bear -= dt) < 0) {
            const n = nodes[b.node], way = Math.sign(b.angle) || 1;
            lump(n.x + way * 4, n.y - 1, way * rand(4, 18), 0, rand(1.8, 2.8), null);
            b.snow = 0; b.bear = rand(8, 50); b.spin -= way * 1.6;
            if (!n.fixed) n.py += .28;
          }
          continue;
        }
        if (b.snow > .2 && Math.random() < .5) puff(nodes[b.node].x, nodes[b.node].y - 3, b.vx * .4 + rand(-25, 25), rand(-30, 0), rand(.8, 1.6));
        b.snow *= Math.exp(-dt * 7);
      }
    }

    // Flakes drift behind the words. Powder falls in front of them, lands on a ledge or is knocked off one.
    let flakes = [], powder = [], due = 0;
    const FULL = 420;
    function puff(x, y, vx, vy, size = rand(.8, 2)) {
      if (powder.length < FULL) powder.push({ x, y, vx, vy, r: size, on: -1, life: rand(1.6, 3.2), loose: .12 });
    }
    function knock(l, i, share, vx, vy) {
      const gone = l.snow[i] * share;
      if (gone < .12) return;
      l.snow[i] -= gone;
      if (Math.random() < gone * .5)
        puff(l.x0 + i * BIN, l.top[i] - l.snow[i], vx * rand(.5, 1) + rand(-45, 45), vy * rand(.5, 1) - rand(10, 90));
    }
    function brush(x, y, vx, vy, radius, force) {
      for (const l of ledges) {
        const from = Math.max(0, Math.floor((x - radius - l.x0) / BIN)), to = Math.min(l.count, (x + radius - l.x0) / BIN);
        for (let i = from; i < to; i++) {
          const f = 1 - Math.hypot(l.x0 + i * BIN - x, l.top[i] - y) / radius;
          if (f > 0) knock(l, i, Math.min(1, f * force), vx, vy);
        }
      }
    }
    function burst(x, y) {
      loosen(.7, (px, py) => Math.hypot(px - x, py - y) < 230);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, cx = Math.cos(a), cy = Math.sin(a);
        air.push(x + cx * 16, y + cy * 16, x + cx * 40, y + cy * 40, 24, [cx * 560, cy * 560, 0], tint(GLOW[(i >> 1) % 5], .55));
      }
      for (const l of ledges) for (let i = 0; i < l.count; i++) {
        const dx = l.x0 + i * BIN - x, dy = l.top[i] - y, d = Math.hypot(dx, dy) || 1, f = 1 - d / 190;
        if (f > 0) knock(l, i, f * 1.3 > 1 ? 1 : f * 1.3, dx / d * 420 * f, dy / d * 260 * f - 170 * f);
      }
      for (const n of nodes) {
        const dx = n.x - x, dy = n.y - y, d = Math.hypot(dx, dy) || 1, f = 1 - d / 220;
        if (f > 0 && !n.fixed) { n.px -= dx / d * f * 2.4; n.py -= dy / d * f * 2.4; }
      }
    }
    function shake(force) {
      loosen(.85, () => Math.random() < force * 1.5);
      for (const l of ledges) for (let i = 0; i < l.count; i++)
        if (Math.random() < force * .3) knock(l, i, rand(.2, .8), rand(-40, 40), -40 * force);
    }

    function powderStep(dt) {
      due += dt * clamp(width / 45, 9, 32);
      while (due > 1) {
        due--;
        if (reach && powder.length < FULL * .6) powder.push({ x: rand(reach.left, reach.right), y: reach.top - rand(0, 60),
          vx: rand(-9, 9), vy: rand(38, 66), r: rand(.8, 1.9), on: Math.floor(Math.random() * ledges.length), life: 30, loose: 0, born: 0 });
      }
      powder = powder.filter(p => {
        p.life -= dt;
        p.loose -= dt;
        if (p.born !== undefined) { p.born += dt; p.vy += (52 - p.vy) * dt * 2; p.vx += (wind * .4 - p.vx) * dt * 1.4; }
        else { p.vy += 560 * dt; const drag = Math.exp(-dt * 1.5); p.vx *= drag; p.vy *= drag; }
        air.at(p.x, p.y, breeze);
        p.vx += breeze[0] * dt * 1.6; p.vy += breeze[1] * dt * 1.6;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.loose <= 0) for (let k = 0; k < ledges.length; k++) {
          if (p.on >= 0 && p.on !== k) continue;
          const l = ledges[k], i = Math.floor((p.x - l.x0) / BIN);
          if (i < 0 || i >= l.count || l.top[i] === Infinity) continue;
          const over = p.y - (l.top[i] - l.snow[i]);
          if (over < 0 || over > 16) continue;
          if (p.vy < 0) continue;
          pile(l, i, p.r * .5, 5);
          return false;
        }
        return p.life > 0 && p.y < height + 6;
      });
    }

    function drawFront() {
      const g = front.ctx;
      g.clearRect(0, 0, front.w, front.h);
      // Moonlit rather than white, so the page stays dark.
      const bank = g.createLinearGradient(0, height - 30, 0, height);
      bank.addColorStop(0, '#d3e6f6');
      bank.addColorStop(1, '#55748f');
      // On a record it sits on the rim, upright however the record hangs.
      g.fillStyle = '#e4f3ff';
      for (const r of records) {
        if (r.state === 'gone' || r.snow < .04) continue;
        const { x, y } = centre(r), deep = r.snow * r.radius * .24;
        g.beginPath();
        g.arc(x, y, r.radius - 1, -TAU / 4 - 1.02 + r.slip, -TAU / 4 + 1.02 + r.slip);
        for (let k = 10; k >= -10; k--) {
          const a = k * .102 + r.slip, thick = deep * Math.cos(k * .157) ** .7 * (1 + .1 * Math.sin(k * 1.3));
          g.lineTo(x + Math.sin(a) * r.radius + Math.sin(r.slip) * thick, y - Math.cos(a) * r.radius - Math.cos(r.slip) * thick);
        }
        g.closePath();
        g.fill();
      }
      for (const l of ledges) {
        let i = 0;
        while (i < l.count) {
          while (i < l.count && l.snow[i] < .25) i++;
          const from = i;
          while (i < l.count && l.snow[i] >= .25 && (i === from || Math.abs(l.top[i] - l.top[i - 1]) < 5)) i++;
          if (i - from < 2) { if (i === from) i++; continue; }
          const at = j => (l.snow[Math.max(from, j - 1)] + l.snow[j] * 2 + l.snow[Math.min(i - 1, j + 1)]) / 4;
          g.beginPath();
          g.moveTo(l.x0 + from * BIN - 1, l.top[from] + .8);
          for (let j = from; j < i; j++) g.lineTo(l.x0 + j * BIN, l.top[j] - at(j));
          g.lineTo(l.x0 + (i - 1) * BIN + 1, l.top[i - 1] + .8);
          for (let j = i - 1; j >= from; j--) g.lineTo(l.x0 + j * BIN, l.top[j] + .8);
          g.closePath();
          g.fillStyle = l === floor ? bank : '#e4f3ff';
          g.fill();
          if (l === floor) continue;
          // A cool shadow under the drift keeps the cream letters crisp.
          g.beginPath();
          for (let j = from; j < i; j++) g[j === from ? 'moveTo' : 'lineTo'](l.x0 + j * BIN, l.top[j] + .9);
          g.strokeStyle = '#5c86ad66';
          g.lineWidth = 1;
          g.stroke();
        }
      }
      drawSlides(g);
      g.fillStyle = '#f2faff';
      for (const p of powder) {
        g.globalAlpha = p.born === undefined ? clamp(p.life, 0, .95) : clamp(p.born * .8, 0, .8);
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    function snowfall(dt, now) {
      const g = back.ctx;
      g.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (pointer) {
          const dx = f.x - pointer.x, dy = f.y - pointer.y;
          const force = Math.max(0, 1 - Math.hypot(dx, dy) / 106);
          f.vx += (dx - dy * .4) * force * dt * 12;
          f.vy += (dy + dx * .4) * force * dt * 12;
        }
        const drag = Math.exp(-dt * 3);
        air.at(f.x, f.y, breeze);
        f.vx = f.vx * drag + wind * dt * 2 + breeze[0] * (1 - drag) * .9;
        f.vy = f.vy * drag + breeze[1] * (1 - drag) * .9;
        f.x += (Math.sin(now * .0008 + f.phase) * 13 + f.vx) * dt;
        f.y += (8 + f.r * 11 + f.vy) * dt;
        let down = f.y > height + 4;
        if (floor && !down) {
          const i = clamp(Math.floor(f.x / BIN), 0, floor.count - 1);
          if (f.y > height - floor.snow[i]) { pile(floor, i, f.r * .7, 14); down = true; }
          else for (const r of records) {
            if (r.state !== 'hang') continue;
            const at = centre(r), dx = f.x - at.x;
            if (Math.abs(dx) > r.radius * .8) continue;
            const rim = f.y - at.y + Math.sqrt(r.radius * r.radius - dx * dx);
            if (rim > 0 && rim < 5) { r.snow = Math.min(1, r.snow + .05); down = true; }
          }
        }
        if (down) { f.y = -3; f.x = Math.random() * width; }
        if (f.x < -4) f.x = width + 3;
        if (f.x > width + 4) f.x = -3;
        const side = Math.abs(f.x / width - .5) * 2; // fainter behind the words
        g.globalAlpha = (.25 + f.r * .21) * (.8 + .2 * Math.cos(now * .002 + f.phase)) * (side < .4 ? .16 : .16 + .84 * Math.min(1, (side - .4) / .54));
        g.fillStyle = f.r > 2 ? '#ffdfa4' : '#e3fffa';
        g.beginPath();
        if (f.r > 2) {
          g.ellipse(f.x, f.y, f.r * 2, .85, 0, 0, TAU);
          g.moveTo(f.x + .85, f.y);
          g.ellipse(f.x, f.y, .85, f.r * 2, 0, 0, TAU);
        } else g.arc(f.x, f.y, f.r, 0, TAU);
        g.fill();
      }
    }

    // The two records hang on springy string. Pull one too far and the string lets go: throw it, and it rolls
    // over the headline and off the page. A new one comes down in its place.
    const records = [...trim.querySelectorAll('i')].map((el, i) => ({
      el, side: i ? -1 : 1, state: 'hang', angle: 0, spin: 0, ext: 0, extV: 0, x: 0, y: 0, vx: 0, vy: 0, turn: 0, turnV: 0, age: 0, snow: 0, slip: 0, slipV: 0, bear: rand(1, 9)
    }));
    const pivot = r => ({ x: r.homeX, y: 0 });

    function place(r) {
      const s = r.el.style;
      if (r.state === 'hang') {
        s.transformOrigin = '50% ' + -r.drop + 'px';
        s.rotate = r.angle + 'rad';
        s.translate = -Math.sin(r.angle) * r.ext + 'px ' + Math.cos(r.angle) * r.ext + 'px';
      } else {
        s.transformOrigin = '50% 50%';
        s.rotate = r.turn + 'rad';
        s.translate = r.x - r.homeX + 'px ' + (r.y - r.length) + 'px';
      }
      r.el.classList.toggle('loose', r.state !== 'hang');
    }
    function rehang(r) {
      Object.assign(r, { state: 'hang', angle: r.side * .12, spin: 0, ext: -r.length - r.radius - 20, extV: 0, age: 0, snow: 0, slip: 0, slipV: 0 });
      r.el.style.visibility = '';
      place(r);
    }
    function snap(r) {
      r.x = r.homeX - Math.sin(r.angle) * (r.length + r.ext);
      r.y = Math.cos(r.angle) * (r.length + r.ext);
      r.turn = r.angle; r.turnV = 0; r.state = 'hand';
      for (const n of nodes) {
        const f = 1 - Math.abs(n.x - r.homeX) / 150;
        if (f > 0 && !n.fixed) n.py += f * 5;
      }
    }
    function bounce(r, nx, ny, deep, give) {
      r.x += nx * deep; r.y += ny * deep;
      const vn = r.vx * nx + r.vy * ny;
      if (vn >= 0) return 0;
      const tx = -ny, ty = nx, hit = -vn, j = (1 + (hit < 70 ? 0 : give)) * hit;
      r.vx += nx * j; r.vy += ny * j;
      // Friction turns the slide into roll: a solid disc takes a third of the slip as speed, the rest as spin.
      const slip = r.vx * tx + r.vy * ty - r.turnV * r.radius;
      const grip = clamp(-slip / 3, -.55 * j - 6, .55 * j + 6);
      r.vx += tx * grip; r.vy += ty * grip;
      r.turnV -= 2 * grip / r.radius;
      return hit;
    }
    function flyStep(r, dt) {
      r.age += dt;
      r.vy += 1750 * dt;
      r.vx *= Math.exp(-dt * .25);
      // Whatever it settles on, it is always a little downhill to the nearest side.
      if (r.age > 1.4) {
        r.way ||= Math.sign(r.vx + (r.x - width / 2) * .1) || 1;
        r.vx += r.way * Math.min(620, r.age * 130) * dt;
        // Caught against a tall letter: hop over it.
        r.stuck = Math.abs(r.vx) < 90 ? r.stuck + dt : 0;
        if (r.stuck > .35) { r.vy = -560; r.vx = r.way * 230; r.stuck = 0; }
      }
      r.x += r.vx * dt; r.y += r.vy * dt; r.turn += r.turnV * dt;
      let best = null;
      for (const l of ledges) {
        const from = Math.max(0, Math.floor((r.x - r.radius - l.x0) / BIN)), to = Math.min(l.count, (r.x + r.radius - l.x0) / BIN);
        for (let i = from; i < to; i++) {
          if (l.top[i] === Infinity) continue;
          const px = l.x0 + i * BIN, py = clamp(r.y, l.top[i], l.bottom), d = Math.hypot(r.x - px, r.y - py), deep = r.radius - d;
          if (deep > 0 && (!best || deep > best.deep)) best = { deep, d, px, py };
        }
      }
      if (best) {
        const up = best.d < 1, hit = bounce(r, up ? 0 : (r.x - best.px) / best.d, up ? -1 : (r.y - best.py) / best.d, best.deep, .46);
        brush(best.px, best.py, r.vx * .5, -Math.min(260, hit * .4), r.radius * .5 + Math.min(70, hit * .09), .8);
        if (hit > 420) shake(Math.min(.5, hit / 3200));
      }
      if (r.y > height - r.radius) bounce(r, 0, -1, r.y - height + r.radius, .5);
      if (r.x < -r.radius * 1.4 || r.x > width + r.radius * 1.4 || r.age > 12) {
        r.state = 'gone'; r.age = 0;
        r.el.style.visibility = 'hidden';
      }
    }
    function recordStep(r, dt) {
      if (r.state === 'gone') { if ((r.age += dt) > .8) rehang(r); return; }
      if (r.state === 'fly') { flyStep(r, dt); return; }
      if (r.state === 'hand') { r.turn += r.turnV * dt; return; }
      if (!r.hold.held) {
        r.spin += (-(5300 / (r.length + Math.max(0, r.ext))) * Math.sin(r.angle) - wind * .012) * dt;
        r.spin *= Math.exp(-1.2 * dt);
        r.angle += r.spin * dt;
        const limit = r.angle * r.side > 0 ? r.edge : 1.05;
        if (Math.abs(r.angle) > limit) { r.angle = Math.sign(r.angle) * limit; r.spin *= -.35; }
        r.extV += (-210 * r.ext - 7 * r.extV) * dt;
        r.ext += r.extV * dt;
      }
      // The string runs past the wire, so a swing takes the lights with it.
      const knot = nodes.reduce((a, b) => Math.abs(b.x - r.homeX) < Math.abs(a.x - r.homeX) ? b : a, nodes[0]);
      if (knot && !knot.fixed) knot.x -= r.spin * knot.y * dt * .5;
    }
    function hit(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, deep = a.radius + b.radius - d;
      if (deep <= 0) return;
      const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      a.x -= nx * deep / 2; a.y -= ny * deep / 2; b.x += nx * deep / 2; b.y += ny * deep / 2;
      if (v < 0) { a.vx += nx * v * .9; a.vy += ny * v * .9; b.vx -= nx * v * .9; b.vy -= ny * v * .9; }
    }

    records.forEach((r, i) => {
      const label = 'Swing the ' + (i ? 'right' : 'left') + ' record';
      r.el.setAttribute('aria-label', label);
      r.el.setAttribute('role', 'button');
      r.el.title = label + ' · Drag, tap or use the arrow keys';
      const push = sign => { if (r.state === 'hang') { r.spin += sign * 3.4; r.extV += 60; wake(); } };
      r.el.addEventListener('keydown', e => {
        if (!running || !['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        push(e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : r.side);
      });
      r.el.addEventListener('click', e => { if (!e.detail && running) push(r.side); });
      r.hold = holdable(r.el, {
        can: () => r.state !== 'gone',
        down(h) {
          const box = intro.getBoundingClientRect();
          if (r.state === 'fly') r.state = 'hand';
          const x = r.state === 'hand' ? r.x : r.homeX - Math.sin(r.angle) * (r.length + r.ext);
          const y = r.state === 'hand' ? r.y : Math.cos(r.angle) * (r.length + r.ext);
          h.offX = h.x - box.left - x; h.offY = h.y - box.top - y;
          r.spin = r.extV = r.turnV = 0;
        },
        move(h) {
          const box = intro.getBoundingClientRect(), x = h.x - box.left - h.offX, y = h.y - box.top - h.offY;
          if (r.state === 'hang') {
            const p = pivot(r), away = Math.hypot(x - p.x, y - p.y), was = r.angle;
            r.angle = clamp(Math.atan2(p.x - x, Math.max(12, y)), -1.25, 1.25);
            if (r.angle * r.side > r.edge) r.angle = r.side * r.edge;
            const over = away - r.length;
            r.ext = over > 0 ? over * .5 : Math.max(over * .5, -r.length * .4);
            r.spin = clamp((r.angle - was) / h.dt, -5, 5);
            if (over > clamp(r.length * .6, 62, 110)) snap(r);
          }
          if (r.state === 'hand') {
            r.turnV = clamp(h.vx / r.radius * .35, -12, 12);
            r.x = clamp(x, 0, width); r.y = clamp(y, r.radius, height - r.radius);
          }
        },
        up(h, tap) {
          if (r.state === 'hand') {
            r.state = 'fly'; r.age = r.way = r.stuck = 0;
            r.vx = clamp(h.vx * .8, -1250, 1250); r.vy = clamp(h.vy * .8, -950, 950);
          } else if (tap) push(r.side);
          else r.spin = clamp(r.spin, -4.5, 4.5) * (h.vx || h.vy ? 1 : 0);
        }
      });
    });

    intro.addEventListener('pointermove', e => {
      if (!running) return;
      const box = intro.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      if (pointer && e.pointerType !== 'touch') {
        const dt = Math.max(4, e.timeStamp - pointer.time) / 1000, vx = clamp((x - pointer.x) / dt, -2600, 2600), vy = clamp((y - pointer.y) / dt, -2600, 2600);
        const steps = clamp(Math.ceil(Math.hypot(x - pointer.x, y - pointer.y) / 14), 1, 12), speed = Math.hypot(vx, vy);
        for (let i = 1; i <= steps; i++) {
          const sx = pointer.x + (x - pointer.x) * i / steps, sy = pointer.y + (y - pointer.y) * i / steps;
          strum(sx, sy, vx / steps, vy / steps);
          if (speed > 60) brush(sx, sy, vx * .22, vy * .22 - 30, 26, Math.min(.85, speed / 900));
        }
        wind += clamp(vx, -900, 900) * dt * .35;
        if (speed > 25) air.push(pointer.x, pointer.y, x, y, clamp(18 + speed * .012, 18, 46), [clamp(vx, -1400, 1400) * .42, clamp(vy, -1400, 1400) * .42, 0],
          tint(GLOW[Math.floor(e.timeStamp / 900) % 5], Math.min(.42, .05 + speed / 5200)));
      }
      pointer = { x, y, time: e.timeStamp };
      wake();
    }, { passive: true });
    intro.addEventListener('pointerleave', () => { pointer = null; });
    intro.addEventListener('pointerdown', e => {
      if (!running || e.button !== 0 || e.target.closest('a, .vinyl-trim i')) return;
      const box = intro.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      const lamp = bulbs.find(b => Math.hypot(nodes[b.node].x - x, nodes[b.node].y + 14 * small - y) < 17);
      if (lamp) { lamp.on = !lamp.on; lamp.blink = performance.now() + 420; lamp.spin += 9; lamp.heat = 1;
        const c = parseInt(COLOURS[lamp.colour].slice(1), 16);
        air.push(x, y, x, y + 10, 30, [0, 260, 0], [c >> 16, c >> 8 & 255, c & 255].map(v => (v / 255) ** 1.6 * 1.3)); }
      else burst(x, y);
      wake();
    }, { passive: true });

    let scrollAt = window.scrollY, scrollTime = 0, scrollSpeed = 0;
    window.addEventListener('scroll', () => {
      const now = performance.now(), dt = Math.max(8, now - scrollTime) / 1000, speed = dt > .2 ? 0 : (window.scrollY - scrollAt) / dt;
      const jerk = clamp(speed - scrollSpeed, -2600, 2600);
      scrollAt = window.scrollY; scrollTime = now; scrollSpeed = speed;
      if (!running || !scene.visible || Math.abs(jerk) < 160) return;
      // The page is the ceiling everything hangs from: when it jerks, they lag behind.
      for (const n of nodes) if (!n.fixed) n.py -= jerk * STEP * .16;
      for (const r of records) if (r.state === 'hang') { r.extV += jerk * .12; r.spin += jerk * .0005 * r.side; }
      if (Math.abs(jerk) > 1500) shake(Math.abs(jerk) / 9000);
    }, { passive: true });

    let left = 0;
    const scene = {
      el: intro,
      measure() {
        width = intro.clientWidth; height = intro.clientHeight;
        back.size(width, height); front.size(width, height); air.size(width, height);
        flakes = Array.from({ length: clamp(Math.round(width * height / 9500), 25, 130) }, () =>
          ({ x: Math.random() * width, y: Math.random() * height, r: rand(.7, 2.4), vx: 0, vy: 0, phase: Math.random() * TAU }));
        powder = [];
        for (const r of records) {
          r.radius = r.el.offsetWidth / 2;
          r.drop = r.el.offsetTop;
          r.length = r.drop + r.radius;
          r.homeX = trim.offsetLeft + r.el.offsetLeft + r.radius;
          const gap = r.side > 0 ? r.homeX - r.radius : width - r.homeX - r.radius;
          r.edge = Math.asin(clamp((gap - 4) / r.length, .12, .85));
          if (r.state !== 'hang') rehang(r);
        }
        hangWire();
        readLedges();
      },
      step(dt, now) {
        clock += dt;
        wind = wind * Math.exp(-dt * .9);
        const gust = wind * 3 + Math.sin(clock * .7) * Math.sin(clock * .23) * 60;
        left = Math.min(left + dt, .05);
        while (left >= STEP) {
          left -= STEP;
          wireStep(gust);
          for (const r of records) recordStep(r, STEP);
          if (records.every(r => r.state === 'fly')) hit(records[0], records[1]);
        }
        for (const r of records) if (r.state !== 'gone') place(r);
        stir(Math.max(dt, .001));
        air.step(dt);
        powderStep(dt);
        settle(dt);
        slideStep(dt);
        snowfall(dt, now);
        drawWire(now);
        drawFront();
        return true;
      },
      start() { for (const r of records) r.spin = -r.side * 1.9; },
      stop() {
        for (const r of records) {
          r.hold.release();
          Object.assign(r, { state: 'hang', angle: 0, spin: 0, ext: 0, extV: 0 });
          r.el.style.visibility = '';
          r.wasX = undefined;
          place(r);
        }
        air.clear();
      },
      release() { for (const r of records) r.hold.release(); },
      focusable: records.map(r => r.el)
    };
    new ResizeObserver(() => { if (running) { scene.measure(); wake(); } }).observe(intro);
    document.fonts?.ready.then(() => { if (running && width) readLedges(); });
    return scene;
  })();
  scenes.push(sky);

  // ---------------------------------------------------------------- the mixer: platters drive everything else
  const booth = (() => {
    const mixer = one(heroArt, '.mixer');
    const decks = [...heroArt.querySelectorAll('.deck')].map((el, i) => {
      const deck = { record: one(el, '.record'), ring: one(el, '.record-ring'), wave: one(el, '.wave'),
        motor: (i ? -1 : 1) * TAU / (i ? 8.5 : 7), angle: 0, spin: 0, play: i ? .7 : .44, gain: 1 };
      deck.spin = deck.motor;
      return deck;
    });
    const bars = [...heroArt.querySelectorAll('.meter i')].map(el => ({ el, at: .6, v: 0 }));
    // Not inherited, so leaning the mixer does not restyle everything drawn on it.
    for (const name of ['--tilt-x', '--tilt-y'])
      try { CSS.registerProperty({ name, syntax: '<angle>', inherits: false, initialValue: '0deg' }); } catch { /* it still works without */ }
    const orbits = [...heroArt.querySelectorAll('.orbit')];
    const pet = one(heroArt, '.pet-cue'), petBars = [...heroArt.querySelectorAll('.pet-cue-beat i')], bob = { y: 0, v: 0 };
    let beat = 0, pitch = 1, due = 0, round = 0;
    const tilt = { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0 };

    decks.forEach((d, i) => {
      const label = 'Scratch deck ' + (i ? 'B' : 'A'), el = d.record;
      el.setAttribute('aria-label', label);
      el.setAttribute('role', 'button');
      el.title = label + ' · Drag, tap or use the arrow keys';
      const flick = sign => { d.spin += sign * 15; wake(); };
      el.addEventListener('keydown', e => {
        if (!running || !['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        flick(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : Math.sign(d.motor));
      });
      el.addEventListener('click', e => { if (!e.detail && running) flick(Math.sign(d.motor)); });
      d.hold = turnable(el, d, 24, () => flick(Math.sign(d.motor)));
    });

    // Anything that turns with the hand: the angle follows the pointer around the middle.
    function turnable(el, body, limit, tap) {
      let cx, cy, polar;
      return holdable(el, {
        down(h) {
          const box = el.getBoundingClientRect();
          cx = box.left + box.width / 2; cy = box.top + box.height / 2;
          polar = Math.atan2(h.y - cy, h.x - cx);
          body.spin = 0;
        },
        move(h) {
          const now = Math.atan2(h.y - cy, h.x - cx), step = near(now - polar);
          polar = now;
          if (Math.hypot(h.x - cx, h.y - cy) < 6) return;
          body.angle += step;
          body.spin += (clamp(step / h.dt, -limit, limit) - body.spin) * .5;
          h.seen = performance.now();
        },
        up(h, tapped) { if (tapped) tap?.(); else if (!h.vx && !h.vy) body.spin = 0; }
      });
    }

    // A cap on a rail: it keeps the speed it was let go with, rubs to a stop and knocks against the ends.
    function rail(track, upright, name, start) {
      const cap = one(track, 'i'), s = { at: start, v: 0, track };
      track.setAttribute('role', 'slider');
      track.setAttribute('aria-label', name);
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', '100');
      if (upright) track.setAttribute('aria-orientation', 'vertical');
      const room = () => Math.max(1, upright ? track.clientHeight - cap.offsetHeight : track.clientWidth - cap.offsetWidth);
      s.paint = () => {
        const px = s.at * room();
        cap.style[upright ? 'top' : 'left'] = px + 'px';
        const value = String(Math.round((upright ? 1 - s.at : s.at) * 100));
        if (s.said !== value) track.setAttribute('aria-valuenow', s.said = value);
      };
      s.step = dt => {
        if (s.hold.held || !s.v) return;
        s.v *= Math.exp(-2.6 * dt);
        s.at += s.v * dt;
        if (s.at < 0 || s.at > 1) { s.at = clamp(s.at, 0, 1); s.v *= -.16; }
        if (Math.abs(s.v) < .02) s.v = 0;
        s.paint();
      };
      s.hold = holdable(track, {
        down() { s.v = 0; },
        move(h) {
          const box = track.getBoundingClientRect(), size = upright ? box.height : box.width;
          s.at = clamp(s.at + (upright ? h.dy : h.dx) / size, 0, 1);
          s.v = 0;
          s.paint();
        },
        up(h, tap) {
          const box = track.getBoundingClientRect();
          if (tap) s.v = ((upright ? (h.y - box.top) / box.height : (h.x - box.left) / box.width) - s.at) * 2.6;
          else s.v = clamp((upright ? h.vy / box.height : h.vx / box.width), -7, 7);
        }
      });
      track.addEventListener('keydown', e => {
        const go = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
        if (!running || !go) return;
        e.preventDefault();
        s.at = clamp(s.at + (upright ? -go : go) * .08, 0, 1);
        s.v = 0;
        s.paint();
        wake();
      });
      return s;
    }
    const cross = rail(one(heroArt, '.crossfader'), false, 'Crossfader', .46);
    const level = rail(one(heroArt, '.fader'), true, 'Level', .28);

    // The Big Knob is the pitch of the whole booth: platters, meters, orbits and the koala's beat.
    const knobEl = one(heroArt, '.knob'), knobFace = one(knobEl, 'span');
    const knob = { angle: 0, spin: 0 };
    const FAR = 2.35;
    knobEl.setAttribute('role', 'slider');
    knobEl.setAttribute('aria-label', 'The Big Knob');
    knobEl.setAttribute('aria-valuemin', '0');
    knobEl.setAttribute('aria-valuemax', '100');
    knob.hold = turnable(knobEl, knob, 18);
    knobEl.addEventListener('keydown', e => {
      const go = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!running || !go) return;
      e.preventDefault();
      knob.spin += go * 2.2;
      wake();
    });
    function knobStep(dt) {
      if (!knob.hold.held) {
        knob.spin *= Math.exp(-3.4 * dt);
        // A soft click in the middle, like the real thing.
        if (Math.abs(knob.angle) < .22 && Math.abs(knob.spin) < 1.6) knob.spin -= (knob.angle * 60 + knob.spin * 6) * dt;
        knob.angle += knob.spin * dt;
      }
      if (Math.abs(knob.angle) > FAR) { knob.angle = Math.sign(knob.angle) * FAR; knob.spin *= -.4; }
      if (knob.drawn !== undefined && Math.abs(knob.drawn - knob.angle) < .002) return;
      knob.drawn = knob.angle;
      knobEl.style.rotate = knob.angle + 'rad';
      knobFace.style.rotate = -knob.angle + 'rad';
      knobEl.setAttribute('aria-valuenow', String(Math.round((knob.angle / FAR + 1) * 50)));
      pitch = 2 ** (knob.angle / FAR * 1.7);
      for (const a of heroArt.getAnimations({ subtree: true })) a.playbackRate = pitch;
    }

    heroArt.addEventListener('pointermove', e => {
      if (!running || e.pointerType === 'touch') return;
      const box = heroArt.getBoundingClientRect();
      tilt.toY = ((e.clientX - box.left) / box.width - .5) * 9;
      tilt.toX = ((e.clientY - box.top) / box.height - .5) * -7;
      wake();
    }, { passive: true });
    heroArt.addEventListener('pointerleave', () => { tilt.toX = tilt.toY = 0; });

    return {
      el: heroArt,
      measure() { cross.paint(); level.paint(); },
      step(dt) {
        knobStep(dt);
        cross.step(dt);
        level.step(dt);
        const gains = [Math.cos(cross.at * Math.PI / 2), Math.sin(cross.at * Math.PI / 2)];
        let loud = 0;
        // The platters move on every frame; meters and playheads only need thirty a second.
        const paint = (due += dt) > .031;
        round += dt * pitch;
        if (paint) { due = 0; orbits.forEach((o, i) => o.style.setProperty('--turn', (round * TAU / (i ? -29 : 22)).toFixed(4) + 'rad')); }
        decks.forEach((d, i) => {
          if (!d.hold.held) {
            d.spin += (d.motor * pitch - d.spin) * (1 - Math.exp(-dt * 2.4));
            d.angle += d.spin * dt;
          } else if (performance.now() - d.hold.held.time > 50) d.spin *= Math.exp(-dt * 30);
          const speed = d.spin / d.motor;
          // The needle follows the platter: scratch it back and the playhead goes back.
          d.play = (d.play + speed * dt / (i ? 9 : 7.4) + 1) % 1;
          d.record.style.rotate = d.angle.toFixed(4) + 'rad';
          if (paint) d.wave.style.setProperty('--play', d.play.toFixed(4));
          const glow = .3 + .7 * Math.min(1, gains[i] * 1.25);
          if (Math.abs(glow - d.gain) > .004) { d.gain = glow; d.wave.style.opacity = d.ring.style.opacity = glow.toFixed(3); }
          loud += gains[i] * Math.min(3, Math.abs(speed));
        });
        loud *= .62 + (1 - level.at) * .52;
        beat += dt * TAU * 1.05 * clamp(loud, 0, 4);
        bars.forEach((b, i) => {
          const wave = Math.max(0, Math.sin(beat + i * 1.9)) * .62 + Math.max(0, Math.sin(beat * .5 + i * .8)) * .38;
          const to = clamp(.1 + wave * loud * .72, .06, 1.25);
          b.v += (320 * (to - b.at) - 17 * b.v) * dt;
          b.at = clamp(b.at + b.v * dt, .04, 1.35);
          const tall = b.at.toFixed(2);
          if (paint && tall !== b.said) b.el.style.transform = 'scaleY(' + (b.said = tall) + ')';
        });
        // The koala nods along to whatever is coming out of the mixer.
        const kick = Math.max(0, Math.sin(beat)) ** 6 * Math.min(1.4, loud);
        bob.v += (-210 * bob.y - 13 * bob.v - kick * 1500) * dt;
        bob.y = clamp(bob.y + bob.v * dt, -9, 5);
        if (paint) {
          pet.style.translate = '0 ' + bob.y.toFixed(1) + 'px';
          petBars.forEach((b, i) => { b.style.transform = 'scaleY(' + clamp(bars[i * 3 + 1].at, .15, 1.2).toFixed(2) + ')'; });
        }
        for (const k of ['X', 'Y']) {
          const low = k.toLowerCase(), v = 'v' + low;
          tilt[v] += (70 * (tilt['to' + k] - tilt[low]) - 9 * tilt[v]) * dt;
          tilt[low] += tilt[v] * dt;
          const lean = tilt[low].toFixed(2) + 'deg';
          if (lean !== tilt['said' + k]) heroArt.style.setProperty('--tilt-' + low, tilt['said' + k] = lean);
        }
        return true;
      },
      start() {},
      stop() {
        this.release();
        for (const d of decks) { d.angle = 0; d.spin = d.motor; d.record.style.rotate = ''; d.wave.style.opacity = d.ring.style.opacity = ''; d.gain = 1; }
        for (const b of bars) { b.el.style.transform = b.said = ''; b.v = 0; }
        Object.assign(tilt, { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0, saidX: '', saidY: '' });
        for (const o of orbits) o.style.removeProperty('--turn');
        pet.style.translate = ''; bob.y = bob.v = 0;
        for (const b of petBars) b.style.transform = '';
        heroArt.style.removeProperty('--tilt-x');
        heroArt.style.removeProperty('--tilt-y');
      },
      release() { for (const x of [...decks, cross, level, knob]) x.hold.release(); },
      hidden: mixer,
      turnable,
      focusable: [...decks.map(d => d.record), cross.track, level.track, knobEl]
    };
  })();
  scenes.push(booth);

  // ---------------------------------------------------------------- the three feature drawings
  // Two decks: two platters that pull each other into step, as coupled clocks do. Each one shakes the surface it
  // stands on, and the two sets of ripples cross. Out of step the pattern slides about; in step it stands still, and
  // the dust gathers where the surface is calm, as sand does on a speaker. The mixer between them is a crossfader.
  const pair = one(document, '.two-deck-visual');
  if (pair) {
    const discs = [...pair.querySelectorAll('.disc')].map((el, i) => ({ el, angle: i ? 2.4 : 0, spin: 0, motor: i ? 1.5 : 1.25, was: 0, loud: 0, gain: 1, x: 0, y: 0, r: 60, cells: [] }));
    const card = pair.closest('.feature'), bridge = one(pair, '.bridge'), label = one(card, '.feature-index'), sheet = layer('pair-canvas', pair, true);
    const bars = [...bridge.querySelectorAll('i')].map(el => ({ el, h: 1, v: 0, x: 0 }));
    const mixer = { x: 0, v: 0, homeX: 0, y: 0, h: 60, room: 24 };
    for (const d of discs) d.hold = booth.turnable(d.el, d, 22, () => { d.spin += 13; });
    mixer.hold = holdable(bridge, {
      down() { mixer.v = 0; },
      move(h) { mixer.x = clamp(mixer.x + h.dx, -mixer.room, mixer.room); },
      up(h, tap) { mixer.v = tap ? (mixer.x > 4 ? -260 : mixer.x < -4 ? 260 : 0) : clamp(h.vx, -900, 900); }
    });

    const CELL = 4, WAVE = 124, TICK = 1 / 120, RIPPLES = 16;
    const small = document.createElement('canvas'), ink = small.getContext('2d');
    let area = null, cols = 0, rows = 0, u, v, calm, crowd, keep, fade, tint, picture, left = 0, dust = [], finger = null;
    const cell = (x, y) => clamp(Math.round((y - area.t) / CELL), 1, rows - 2) * cols + clamp(Math.round((x - area.l) / CELL), 1, cols - 2);

    function lay() { // a fresh surface with the dust spread evenly
      u.fill(0); v.fill(0); calm.fill(0);
      dust = Array.from({ length: Math.round(clamp((area.r - area.l) * (area.b - area.t) / 260, 160, 380)) }, () => {
        const p = { x: 0, y: 0, vx: 0, vy: 0, s: rand(1, 1.9) };
        do { p.x = rand(area.l + 4, area.r - 4); p.y = rand(area.t + 4, area.b - 8); } while (fade[cell(p.x, p.y)] < .05 || discs.some(d => Math.hypot(p.x - d.x, p.y - d.y) < d.r + 3));
        return p;
      });
    }
    function dab(x, y, force) {
      const c = Math.round((x - area.l) / CELL), r = Math.round((y - area.t) / CELL);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        if (c + i < 1 || c + i > cols - 2 || r + j < 1 || r + j > rows - 2) continue;
        v[(r + j) * cols + c + i] += force * Math.exp(-(i * i + j * j) / 4);
      }
    }
    function ripple() {
      const k = (WAVE / CELL) ** 2 * TICK;
      for (let r = 1; r < rows - 1; r++) for (let i = r * cols + 1, end = i + cols - 2; i < end; i++) v[i] = (v[i] + (u[i - 1] + u[i + 1] + u[i - cols] + u[i + cols] - 4 * u[i]) * k) * keep[i];
      for (let i = cols, end = (rows - 1) * cols; i < end; i++) u[i] += v[i] * TICK;
      for (let c = 0; c < cols; c++) { u[c] = u[c + cols]; u[(rows - 1) * cols + c] = u[(rows - 2) * cols + c]; }
      for (let r = 0; r < rows; r++) { u[r * cols] = u[r * cols + 1]; u[r * cols + cols - 1] = u[r * cols + cols - 2]; }
      for (const d of discs) { // under a platter the surface does what the platter does
        const beat = Math.min(1, 30 / (RIPPLES * Math.abs(d.spin) + 1)) ** 2 * Math.min(1, Math.abs(d.spin) * 1.2);
        const now = d.gain * (.85 * beat * Math.sin(d.angle * RIPPLES) + d.loud * Math.sin(d.angle * 3));
        for (const [i, w] of d.cells) { u[i] += (now - u[i]) * w; v[i] *= 1 - w; }
      }
      const soft = TICK * 1.6;
      for (let i = 0; i < u.length; i++) calm[i] += (u[i] * u[i] - calm[i]) * soft;
    }
    function drift(dt) {
      const grip = Math.exp(-dt * 7);
      crowd.fill(0); // grains need room, so they spread along a line instead of heaping up
      for (const p of dust) { const i = cell(p.x + rand(-5, 5), p.y + rand(-5, 5)); crowd[i] += 2; crowd[i - 1]++; crowd[i + 1]++; crowd[i - cols]++; crowd[i + cols]++; }
      for (const p of dust) {
        const i = cell(p.x, p.y), o = cell(p.x + rand(-5, 5), p.y + rand(-5, 5)), shake = Math.sqrt(calm[i]);
        const slope = n => calm[i + n] - calm[i - n] - (fade[i + n] - fade[i - n]) * .3 + (crowd[o + n] - crowd[o - n]) * .03; // the edges are uphill
        // Shaken about, more where it shakes more, and downhill to where it is quiet.
        const kick = clamp(shake, .06, 1.4) * 420 * Math.sqrt(dt);
        p.vx = (p.vx - slope(1) * 2000 * dt) * grip + rand(-1, 1) * kick * .32;
        p.vy = (p.vy - slope(cols) * 2000 * dt) * grip + rand(-1, 1) * kick * .32;
        const x = p.x, y = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (!fade[cell(p.x, p.y)] && fade[i]) { p.x = x; p.y = y; p.vx *= -.5; p.vy *= -.5; }
        for (const d of discs) { // the rim sweeps it along
          const dx = p.x - d.x, dy = p.y - d.y, q = Math.hypot(dx, dy) || 1;
          if (q > d.r + 2) continue;
          const nx = dx / q, ny = dy / q, sweep = clamp(d.spin * d.r, -900, 900) * .3;
          p.x = d.x + nx * (d.r + 2); p.y = d.y + ny * (d.r + 2);
          p.vx = -ny * sweep + nx * (30 + Math.abs(sweep) * .5); p.vy = nx * sweep + ny * (30 + Math.abs(sweep) * .5);
        }
        if (p.x < area.l + 3) { p.x = area.l + 3; p.vx = Math.abs(p.vx); } else if (p.x > area.r - 3) { p.x = area.r - 3; p.vx = -Math.abs(p.vx); }
        if (p.y < area.t + 3) { p.y = area.t + 3; p.vy = Math.abs(p.vy); } else if (p.y > area.b - 6) { p.y = area.b - 6; p.vy = -Math.abs(p.vy); }
      }
    }
    function draw() {
      const g = sheet.ctx, px = picture.data;
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        // Only the crests are lit: gold by the first deck, pink by the second.
        const up = Math.max(0, u[i]), k = i * 4;
        px[k] = 255; px[k + 1] = 218 - 118 * tint[c]; px[k + 2] = 120 + 10 * tint[c];
        px[k + 3] = Math.min(1, up * up * 2.6) * 74 * fade[i];
      }
      ink.putImageData(picture, 0, 0);
      g.clearRect(0, 0, sheet.w, sheet.h);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(small, -CELL / 2, -CELL / 2, cols * CELL, rows * CELL);
      const middle = (discs[0].x + discs[1].x) / 2;
      for (const side of [0, 1]) {
        g.fillStyle = side ? '#ff8fa3' : '#ffe2a0';
        g.beginPath();
        for (const p of dust) if ((p.x > middle) === !!side) g.rect(p.x - area.l - p.s / 2, p.y - area.t - p.s / 2, p.s, p.s);
        g.fill();
      }
    }
    card.addEventListener('pointermove', e => {
      if (!running || !area || discs.some(d => d.hold.held) || mixer.hold.held) { finger = null; return; }
      const box = pair.getBoundingClientRect(), x = e.clientX - box.left - pair.clientLeft, y = e.clientY - box.top;
      if (finger && y < area.b) {
        const far = Math.hypot(x - finger.x, y - finger.y);
        if (far < 90) dab(x, y, -Math.min(7, far * .55));
        for (const p of dust) { const k = Math.max(0, 1 - Math.hypot(p.x - x, p.y - y) / 26); if (k) { p.vx += (x - finger.x) * k * 9; p.vy += (y - finger.y) * k * 9; } }
      }
      finger = { x, y };
    }, { passive: true });
    card.addEventListener('pointerleave', () => { finger = null; });

    scenes.push({
      el: pair,
      measure() {
        const l = -pair.offsetLeft, t = -pair.offsetTop, w = card.clientWidth, h = pair.offsetTop + pair.offsetHeight + 6;
        if (area && sheet.w === w && sheet.h === h) return;
        area = { l, t, r: l + w, b: t + h };
        sheet.size(w, h);
        sheet.el.style.left = l + 'px'; sheet.el.style.top = t + 'px';
        cols = Math.ceil(w / CELL) + 1; rows = Math.ceil(h / CELL) + 1;
        small.width = cols; small.height = rows;
        picture = ink.createImageData(cols, rows);
        u = new Float32Array(cols * rows); v = new Float32Array(cols * rows); calm = new Float32Array(cols * rows); crowd = new Float32Array(cols * rows);
        // It dies away towards the edges and the words, so they stay clear and little comes back to blur the pattern.
        const words = document.createRange(); words.selectNodeContents(label);
        const at = words.getBoundingClientRect(), from = card.getBoundingClientRect(), tag = { l: at.left - from.left - 6, r: at.right - from.left + 6, t: at.top - from.top - 5, b: at.bottom - from.top + 5 };
        fade = Float32Array.from({ length: cols * rows }, (_, i) => { const r = Math.floor(i / cols), c = i % cols, x = c * CELL, y = r * CELL;
          const off = Math.hypot(Math.max(tag.l - x, 0, x - tag.r), Math.max(tag.t - y, 0, y - tag.b)) / CELL;
          const k = clamp(Math.min(Math.min(r, rows - 1 - r, c, cols - 1 - c) / 9, off / 4), 0, 1);
          return k * k * (3 - 2 * k); });
        keep = fade.map(k => Math.exp(-TICK * (1.1 + 16 * (1 - k))));
        for (const d of discs) {
          d.r = d.el.offsetWidth / 2; d.x = d.el.offsetLeft + d.r; d.y = d.el.offsetTop + d.r; d.cells = [];
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const w = clamp((d.r - 1 - Math.hypot(l + c * CELL - d.x, t + r * CELL - d.y)) / CELL + .5, 0, 1); if (w) d.cells.push([r * cols + c, w]); }
        }
        mixer.homeX = bridge.offsetLeft + bridge.offsetWidth / 2; mixer.y = bridge.offsetTop; mixer.h = bridge.offsetHeight;
        bars.forEach(b => { b.x = b.el.offsetLeft + b.el.offsetWidth / 2 - bridge.offsetWidth / 2; });
        tint = Float32Array.from({ length: cols }, (_, c) => { const k = clamp((l + c * CELL - discs[0].x) / (discs[1].x - discs[0].x), 0, 1); return k * k * (3 - 2 * k); });
        lay();
      },
      start() { discs[1].angle = discs[0].angle + 2.6; },
      release() { for (const d of discs) d.hold.release(); mixer.hold.release(); },
      stop() {
        this.release(); area = null; mixer.x = mixer.v = 0; bridge.style.translate = '';
        for (const d of discs) { d.el.style.rotate = ''; d.spin = d.loud = 0; }
        for (const b of bars) { b.el.style.transform = ''; b.h = 1; b.v = 0; }
      },
      step(dt) {
        const gap = near(discs[1].angle - discs[0].angle);
        discs.forEach((d, i) => {
          if (d.hold.held) { if (performance.now() - d.hold.held.time > 50) d.spin *= Math.exp(-dt * 30); return; }
          d.spin += ((d.motor - d.spin) * 1.3 + Math.sin(gap) * (i ? -2.6 : 2.6)) * dt;
          d.angle += d.spin * dt;
        });
        // The crossfader slides, and stays where it is put.
        if (!mixer.hold.held) {
          mixer.v *= Math.exp(-dt * 5); mixer.x += mixer.v * dt;
          if (Math.abs(mixer.x) > mixer.room) { mixer.x = Math.sign(mixer.x) * mixer.room; mixer.v = 0; }
        }
        const side = mixer.x / mixer.room;
        discs[0].gain = clamp(1.1 - Math.max(0, side) * 1.1, 0, 1); discs[1].gain = clamp(1.1 + Math.min(0, side) * 1.1, 0, 1);
        for (const d of discs) { // a scratch is loud
          d.loud = Math.min(1.5, d.loud * Math.exp(-dt * 2.6) + Math.abs(d.spin - d.was) * .05); d.was = d.spin;
          d.el.style.rotate = d.angle + 'rad';
        }
        left = Math.min(left + dt, .04);
        while (left >= TICK) { left -= TICK; ripple(); }
        drift(dt);
        // The meters stand on springs, over the same surface.
        bars.forEach((b, i) => {
          const x = mixer.homeX + mixer.x + b.x, up = Math.abs(u[cell(x, mixer.y - 8)]) + Math.abs(u[cell(x, mixer.y + mixer.h + 8)]);
          b.v += ((.3 + Math.min(1, up * (i % 2 ? .75 : .95)) - b.h) * 420 - b.v * 13) * dt;
          b.h = clamp(b.h + b.v * dt, .12, 1.12);
          b.el.style.transform = 'scaleY(' + b.h.toFixed(3) + ')';
        });
        bridge.style.translate = mixer.x.toFixed(2) + 'px 0';
        draw();
        return true;
      }
    });
  }

  // The set keeps moving: what is playing is liquid gold, and it pours from one track into the next, so for a moment
  // it is in both, as a mix is. After the last track it leaps back to the first. The tracks hang on taut strings.
  const flow = one(document, '.flow-visual');
  if (flow) {
    const card = flow.closest('.feature'), sheet = layer('flow-canvas', flow, true);
    const dots = [...flow.querySelectorAll('.flow-node')].map(el => ({ el, x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: 0, fill: 0, r: 24, homeX: 0, homeY: 0 }));
    const strings = [0, 1].map(() => Array.from({ length: 9 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })));
    const DROPS = 46, GAP = 6, REACH = 13, CELL = 3, EDGE = 1.15, LEAP = 900, AIR = .78;
    const drops = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, to: 1, wait: 0, air: 0 }));
    let at = 1, rest = 0, finger = null, area = { l: 0, t: 0, r: 0, b: 0 }, cols = 0, rows = 0, field = null;

    const cx = d => d.homeX + d.x, cy = d => d.homeY + d.y;
    function settle() {
      dots.forEach(d => { d.x = d.y = d.vx = d.vy = 0; });
      drops.forEach((p, i) => { // a sunflower: an even disc
        const r = dots[1].r * .92 * Math.sqrt((i + .5) / DROPS), a = i * 2.39996;
        p.x = cx(dots[1]) + Math.cos(a) * r; p.y = cy(dots[1]) + Math.sin(a) * r;
        p.vx = p.vy = p.wait = p.air = 0; p.to = 1;
      });
      strings.forEach((s, i) => { const e = ends(i); s.forEach((p, n) => { const k = n / (s.length - 1); p.x = e.ax + (e.bx - e.ax) * k; p.y = e.ay + (e.by - e.ay) * k; p.vx = p.vy = 0; }); });
      at = 1; rest = 1.6;
    }
    // Pour the gold into track i: the nearest drops go first.
    function pour(i) {
      const to = dots[i], away = p => Math.hypot(p.x - cx(to), p.y - cy(to));
      [...drops].sort((a, b) => away(a) - away(b)).forEach((p, n) => {
        if (p.to === i && !p.next) return;
        p.next = i + 1; p.wait = n / DROPS * 1.05;
      });
      at = i; rest = 3.6;
    }
    function set(p) {
      const i = p.next - 1, far = Math.abs(i - p.to) > 1;
      p.to = i; p.next = 0;
      if (!far) return;
      p.air = AIR + rand(-.05, .05);
      p.vx = (cx(dots[i]) - p.x) / p.air + rand(-14, 14);
      p.vy = (cy(dots[i]) - p.y) / p.air - LEAP * p.air / 2 + rand(-14, 14);
    }
    function ends(i) {
      const a = dots[i], b = dots[i + 1], dx = cx(b) - cx(a), dy = cy(b) - cy(a), d = Math.hypot(dx, dy) || 1;
      const from = Math.min(a.r + 8, d / 2), to = Math.min(b.r + 8, d / 2);
      return { ax: cx(a) + dx / d * from, ay: cy(a) + dy / d * from, bx: cx(b) - dx / d * to, by: cy(b) - dy / d * to, room: d - from - to };
    }
    dots.forEach((d, i) => {
      d.hold = holdable(d.el, {
        down() { d.vx = d.vy = 0; },
        move(h) {
          d.x = clamp(d.x + h.dx, area.l + d.r - d.homeX, area.r - d.r - d.homeX); d.y = clamp(d.y + h.dy, area.t + d.r - d.homeY, area.b - d.r - d.homeY);
          d.vx = clamp(h.vx, -1500, 1500); d.vy = clamp(h.vy, -1500, 1500);
        },
        up(h, tap) {
          d.vx = tap ? 0 : clamp(h.vx, -1500, 1500); d.vy = tap ? 230 : clamp(h.vy, -1500, 1500);
          if (tap) pour(i);
        }
      });
    });
    card.addEventListener('pointermove', e => {
      const box = flow.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      const dt = finger ? Math.max(6, e.timeStamp - finger.time) / 1000 : 1;
      finger = { x, y, time: e.timeStamp, vx: finger ? clamp((x - finger.x) / dt, -1600, 1600) : 0, vy: finger ? clamp((y - finger.y) / dt, -1600, 1600) : 0, fresh: true };
    }, { passive: true });
    card.addEventListener('pointerleave', () => { finger = null; });

    function move(h) {
      // The tracks.
      for (const d of dots) { d.fx -= 26 * d.x + 3.4 * d.vx; d.fy -= 26 * d.y + 3.4 * d.vy; }
      for (let i = 0; i < 2; i++) {
        const a = dots[i], b = dots[i + 1], fx = 110 * (b.x - a.x), fy = 110 * (b.y - a.y);
        a.fx += fx; a.fy += fy; b.fx -= fx; b.fy -= fy;
      }
      for (const d of dots) {
        if (d.hold.held) { if (performance.now() - d.hold.held.time > 60) d.vx = d.vy = 0; } else {
          d.vx += d.fx * h; d.vy += d.fy * h; d.x += d.vx * h; d.y += d.vy * h;
          if (cx(d) < area.l + d.r) { d.x = area.l + d.r - d.homeX; d.vx = Math.abs(d.vx) * .7; }
          if (cx(d) > area.r - d.r) { d.x = area.r - d.r - d.homeX; d.vx = -Math.abs(d.vx) * .7; }
          if (cy(d) < area.t + d.r) { d.y = area.t + d.r - d.homeY; d.vy = Math.abs(d.vy) * .7; }
          if (cy(d) > area.b - d.r) { d.y = area.b - d.r - d.homeY; d.vy = -Math.abs(d.vy) * .7; }
        }
        d.fx = d.fy = 0;
      }
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { // they knock into each other
        const a = dots[i], b = dots[j], dx = cx(b) - cx(a), dy = cy(b) - cy(a), d = Math.hypot(dx, dy) || 1, deep = a.r + b.r + 2 - d;
        if (deep <= 0) continue;
        const nx = dx / d, ny = dy / d, wa = a.hold.held ? 0 : 1, wb = b.hold.held ? 0 : 1, sum = wa + wb || 1, hit = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        a.x -= nx * deep * wa / sum; a.y -= ny * deep * wa / sum; b.x += nx * deep * wb / sum; b.y += ny * deep * wb / sum;
        if (hit < 0) { const j2 = -1.75 * hit / sum; a.vx -= nx * j2 * wa; a.vy -= ny * j2 * wa; b.vx += nx * j2 * wb; b.vy += ny * j2 * wb; }
      }
      // The strings.
      strings.forEach((s, i) => {
        const e = ends(i), n = s.length - 1, drag = Math.exp(-h * 5);
        s[0].x = e.ax; s[0].y = e.ay; s[n].x = e.bx; s[n].y = e.by;
        for (let k = 1; k < n; k++) { const p = s[k]; p.vx = (p.vx + 9000 * (s[k - 1].x + s[k + 1].x - 2 * p.x) * h) * drag; p.vy = (p.vy + 9000 * (s[k - 1].y + s[k + 1].y - 2 * p.y) * h) * drag; }
        for (let k = 1; k < n; k++) { s[k].x += s[k].vx * h; s[k].y += s[k].vy * h; }
      });
      // The gold: drops that keep their distance, hang together, and are drawn to their track, which feels the pull.
      for (const p of drops) {
        if (p.next && (p.wait -= h) <= 0) set(p);
        if (p.air > 0) { p.air -= h; p.vy += LEAP * h; } else {
          const d = dots[p.to], dx = cx(d) - p.x, dy = cy(d) - p.y, far = Math.hypot(dx, dy), f = 1700 / Math.max(far, 24);
          p.vx += dx * f * h; p.vy += dy * f * h;
          const thick = 1 - Math.exp(-h * 5.5);
          p.vx += (d.vx - p.vx) * thick; p.vy += (d.vy - p.vy) * thick;
          d.fx -= dx * f * .03; d.fy -= dy * f * .03;
        }
        p.px = p.x; p.py = p.y; p.x += p.vx * h; p.y += p.vy * h;
      }
      const mix = 1 - Math.exp(-h * 9);
      for (let i = 0; i < DROPS; i++) for (let j = i + 1; j < DROPS; j++) {
        const a = drops[i], b = drops[j], dx = b.x - a.x, dy = b.y - a.y, q = dx * dx + dy * dy;
        if (q > GAP * GAP * 4.4 || (a.air > 0) !== (b.air > 0)) continue; // what is in the air has let go
        const d = Math.sqrt(q) || .01, off = d < GAP ? (d - GAP) * .5 : (d - GAP) * .0022, ox = dx / d * off * .8, oy = dy / d * off * .8;
        a.x += ox; a.y += oy; b.x -= ox; b.y -= oy;
        if (a.air > 0) continue;
        const tx = (b.vx - a.vx) * mix * .5 * h, ty = (b.vy - a.vy) * mix * .5 * h;
        a.x += tx; a.y += ty; b.x -= tx; b.y -= ty;
      }
      for (const p of drops) {
        p.vx = clamp((p.x - p.px) / h, -1500, 1500); p.vy = clamp((p.y - p.py) / h, -1500, 1500);
        if (p.x < area.l + 4) { p.x = area.l + 4; p.vx = Math.abs(p.vx) * .4; } else if (p.x > area.r - 4) { p.x = area.r - 4; p.vx = -Math.abs(p.vx) * .4; }
        if (p.y < area.t + 4) { p.y = area.t + 4; p.vy = Math.abs(p.vy) * .4; } else if (p.y > area.b - 4) { p.y = area.b - 4; p.vy = -Math.abs(p.vy) * .4; }
      }
    }

    // One smooth skin round all the drops: add up how close each is, and trace the line where the sum is EDGE.
    function skin(g) {
      field.fill(0);
      const splat = (x, y, reach, value) => {
        const c0 = Math.max(0, Math.ceil((x - area.l - reach) / CELL)), c1 = Math.min(cols - 1, Math.floor((x - area.l + reach) / CELL));
        const r0 = Math.max(0, Math.ceil((y - area.t - reach) / CELL)), r1 = Math.min(rows - 1, Math.floor((y - area.t + reach) / CELL));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
          const dx = area.l + c * CELL - x, dy = area.t + r * CELL - y;
          field[r * cols + c] += value(dx * dx + dy * dy);
        }
      };
      // A full track is a clean circle: the ring takes over from the drops inside it.
      for (const d of dots) d.full = clamp((d.fill - .55) / .4, 0, 1);
      for (const p of drops) {
        let share = 1;
        if (p.air <= 0) for (const d of dots) if (d.full && (p.x - cx(d)) ** 2 + (p.y - cy(d)) ** 2 < (d.r + 3) ** 2) share = 1 - d.full * .95;
        splat(p.x, p.y, REACH, q => { const k = 1 - q / (REACH * REACH); return k > 0 ? k * k * share : 0; });
      }
      for (const d of dots) { const full = d.full; if (full) { const rr = (d.r - 1) ** 2; splat(cx(d), cy(d), d.r * 1.35, q => EDGE * full * Math.min(6, (rr / (q || 1)) ** 5)); } }
      g.beginPath();
      const X = c => area.l + c * CELL, Y = r => area.t + r * CELL;
      for (let r = 0; r < rows - 1; r++) for (let c = 0, run = -1; c < cols; c++) {
        const i = r * cols + c, end = c === cols - 1;
        const a = field[i] - EDGE, b = end ? -1 : field[i + 1] - EDGE, d = field[i + cols] - EDGE, e = end ? -1 : field[i + cols + 1] - EDGE;
        const full = !end && a >= 0 && b >= 0 && d >= 0 && e >= 0;
        if (full) { if (run < 0) run = c; continue; }
        if (run >= 0) { g.rect(X(run), Y(r), (c - run) * CELL, CELL); run = -1; }
        if (end || (a < 0 && b < 0 && d < 0 && e < 0)) continue;
        let first = true;
        const put = (x, y) => { first ? g.moveTo(x, y) : g.lineTo(x, y); first = false; };
        const side = (v, w, x0, y0, x1, y1) => { if (v >= 0) put(x0, y0); if ((v >= 0) !== (w >= 0)) { const k = v / (v - w); put(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); } };
        side(a, b, X(c), Y(r), X(c + 1), Y(r)); side(b, e, X(c + 1), Y(r), X(c + 1), Y(r + 1));
        side(e, d, X(c + 1), Y(r + 1), X(c), Y(r + 1)); side(d, a, X(c), Y(r + 1), X(c), Y(r));
        g.closePath();
      }
      g.fill();
    }
    const blend = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(' ') + ')';
    function draw() {
      const g = sheet.ctx;
      g.save();
      g.clearRect(0, 0, sheet.w, sheet.h);
      g.translate(-area.l, -area.t);
      g.lineWidth = 1; g.lineCap = 'round'; g.strokeStyle = '#817982';
      strings.forEach((s, i) => {
        if (ends(i).room < 3) return;
        g.beginPath(); g.moveTo(s[0].x, s[0].y);
        for (let k = 1; k < s.length - 1; k++) g.quadraticCurveTo(s[k].x, s[k].y, (s[k].x + s[k + 1].x) / 2, (s[k].y + s[k + 1].y) / 2);
        g.lineTo(s[s.length - 1].x, s[s.length - 1].y); g.stroke();
      });
      for (const d of dots) {
        if (d.fill > .02) { g.beginPath(); g.arc(cx(d), cy(d), d.r + 12 * d.fill, 0, TAU); g.fillStyle = '#ffda7817'; g.fill(); }
        g.beginPath(); g.arc(cx(d), cy(d), d.r - .5, 0, TAU); g.fillStyle = '#1e1c23'; g.fill();
      }
      g.fillStyle = '#ffda78';
      skin(g);
      g.restore();
    }
    scenes.push({
      el: flow, start() { settle(); },
      release() { for (const d of dots) d.hold.release(); },
      measure() {
        const l = -flow.offsetLeft, t = -flow.offsetTop, w = card.clientWidth, h = flow.offsetTop + flow.offsetHeight;
        for (const d of dots) { d.homeX = d.el.offsetLeft + d.el.offsetWidth / 2; d.homeY = d.el.offsetTop + d.el.offsetHeight / 2; d.r = d.el.offsetWidth / 2; }
        if (field && sheet.w === w && sheet.h === h) return;
        area = { l, t, r: l + w, b: t + h };
        sheet.size(w, h);
        sheet.el.style.left = l + 'px'; sheet.el.style.top = t + 'px';
        cols = Math.ceil(w / CELL) + 1; rows = Math.ceil(h / CELL) + 1; field = new Float32Array(cols * rows);
        settle();
      },
      stop() { this.release(); field = null; for (const d of dots) { d.x = d.y = d.vx = d.vy = d.fill = 0; d.el.style.translate = d.el.style.color = d.el.style.borderColor = ''; } },
      step(dt) {
        if (finger?.fresh && !dots.some(d => d.hold.held)) { // a hand through it
          finger.fresh = false;
          const near2 = p => Math.max(0, 1 - Math.hypot(p.x - finger.x, p.y - finger.y) / 34);
          for (const p of drops) { const k = near2(p) * .5; p.vx += finger.vx * k; p.vy += finger.vy * k; }
          for (const s of strings) for (const p of s) { const k = near2(p) * .4; p.vx += finger.vx * k; p.vy += finger.vy * k; }
        }
        const steps = Math.max(1, Math.ceil(dt * 240));
        for (let n = 0; n < steps; n++) move(dt / steps);
        for (const d of dots) {
          let count = 0;
          for (const p of drops) if (p.air <= 0 && Math.hypot(p.x - cx(d), p.y - cy(d)) < d.r + 3) count++;
          d.fill += (count / DROPS - d.fill) * Math.min(1, dt * 14);
          d.el.style.translate = d.x.toFixed(2) + 'px ' + d.y.toFixed(2) + 'px';
        }
        draw();
        for (const d of dots) { // the number is dark where there is gold behind it
          const behind = field[clamp(Math.round((cy(d) - area.t) / CELL), 0, rows - 1) * cols + clamp(Math.round((cx(d) - area.l) / CELL), 0, cols - 1)];
          const ring = clamp((d.fill - .55) / .4, 0, 1);
          d.el.style.color = blend([176, 169, 178], [23, 22, 25], clamp((behind - EDGE * .75) / (EDGE * .4), 0, 1)); d.el.style.borderColor = blend([119, 112, 123], [255, 218, 120], ring);
        }
        if (!dots.some(d => d.hold.held) && (rest -= dt) <= 0) pour((at + 1) % 3);
        return true;
      }
    });
  }

  // Your tracks stay yours: solid things with weight. Throw one and it knocks the others off the shelf, bounces off
  // the card and tumbles, but it cannot leave, and once it is quiet they all go home.
  const shelf = one(document, '.library-visual');
  if (shelf) {
    const card = shelf.closest('.feature'), floor = card.querySelector('h3');
    const tracks = [...shelf.children].map(el => ({ el, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, at: 'home', wait: 0 }));
    const STEP = 1 / 480, G = 1500, hits = [];
    let left = 0, quiet = 0, loose = 0, area = null, seen = 0, finger = null;
    const local = (x, y) => { const box = shelf.getBoundingClientRect(); return { x: x - box.left, y: y - box.top }; };
    const free = t => { if (t.at !== 'loose') { t.at = 'loose'; t.va = clamp(t.va, -14, 14); } quiet = loose = 0; };

    tracks.forEach((t, i) => {
      t.hold = holdable(t.el, {
        down(h) {
          const p = local(h.x, h.y), c = Math.cos(t.a), s = Math.sin(t.a), dx = p.x - t.x, dy = p.y - t.y;
          t.grab = { x: p.x, y: p.y, u: dx * c + dy * s, v: dy * c - dx * s };
        },
        move(h) { free(t); const p = local(h.x, h.y); t.grab.x = p.x; t.grab.y = p.y; },
        up(h, tap) {
          t.grab = null;
          if (tap) { free(t); t.vy = -rand(480, 600); t.vx = rand(-90, 90); t.va = (i % 2 ? -1 : 1) * rand(4, 8); }
        }
      });
    });
    // Point (px, py) of a is inside b, or past a wall when b is null. n points from b to a.
    function touch(a, b, px, py, nx, ny, deep) {
      const ax = px - a.x, ay = py - a.y, bx = b ? px - b.x : 0, by = b ? py - b.y : 0, ibm = b ? b.im : 0, ibi = b ? b.ii : 0;
      const an = ax * ny - ay * nx, bn = bx * ny - by * nx, tx = -ny, ty = nx, at = ax * ty - ay * tx, bt = bx * ty - by * tx;
      const speed = (a.vx - ay * a.va - (b ? b.vx - by * b.va : 0)) * nx + (a.vy + ax * a.va - (b ? b.vy + bx * b.va : 0)) * ny;
      const push = Math.min(deep, 2.5) / (a.im + ibm + an * an * a.ii + bn * bn * ibi);
      const shove = (dx, dy, ra, rb, f) => {
        a.x += dx * f * a.im; a.y += dy * f * a.im; a.a += ra * f * a.ii;
        if (b) { b.x -= dx * f * ibm; b.y -= dy * f * ibm; b.a -= rb * f * ibi; }
      };
      shove(nx, ny, an, bn, push);
      const slip = (a.x - a.px) * tx + (a.y - a.py) * ty + (a.a - a.pa) * at - (b ? (b.x - b.px) * tx + (b.y - b.py) * ty + (b.a - b.pa) * bt : 0);
      shove(tx, ty, at, bt, -clamp(slip / (a.im + ibm + at * at * a.ii + bt * bt * ibi), -push * .42, push * .42));
      if (speed < -110) hits.push({ a, b, nx, ny, an, bn, speed });
      if (b && speed < -230) for (const t of [a, b]) if (t.at === 'home') t.knocked = true;
    }
    const corners = t => { const c = Math.cos(t.a), s = Math.sin(t.a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [t.x + u * t.w * c - v * t.h * s, t.y + u * t.w * s + v * t.h * c]); };
    function into(a, b) { // the corners of a that are inside b
      const c = Math.cos(b.a), s = Math.sin(b.a);
      for (const [x, y] of corners(a)) {
        const dx = x - b.x, dy = y - b.y, u = dx * c + dy * s, v = dy * c - dx * s, du = b.w - Math.abs(u), dv = b.h - Math.abs(v);
        if (du <= 0 || dv <= 0) continue;
        const k = du < dv ? Math.sign(u) : Math.sign(v) || 1;
        du < dv ? touch(a, b, x, y, c * k, s * k, du) : touch(a, b, x, y, -s * k, c * k, dv);
      }
    }
    function solve() {
      hits.length = 0;
      for (const t of tracks) {
        if (t.at === 'loose') { t.vy += G * STEP; t.vx *= 1 - STEP * .3; t.va *= 1 - STEP * .8; }
        else if (t.wait > 0) { t.wait -= STEP; t.vx = t.vy = t.va = 0; }
        else {
          const k = t.at === 'home' ? 95 : 70, c = t.at === 'home' ? 7 : 11;
          t.vx += (-k * (t.x - t.homeX) - c * t.vx) * STEP; t.vy += (-k * (t.y - t.homeY) - c * t.vy) * STEP; t.va += (-k * near(t.a) - c * t.va) * STEP;
          if (t.at === 'back' && Math.hypot(t.x - t.homeX, t.y - t.homeY) + Math.abs(near(t.a)) * 60 < 5) { t.at = 'home'; t.a = near(t.a); }
        }
        if (t.grab) { // held by the point you took it at, so it swings from there
          const c = Math.cos(t.a), s = Math.sin(t.a), rx = t.grab.u * c - t.grab.v * s, ry = t.grab.u * s + t.grab.v * c;
          const jx = (clamp((t.grab.x - t.x - rx) * 22, -2400, 2400) - t.vx + ry * t.va) / (t.im + ry * ry * t.ii) * .3;
          t.vx += jx * t.im; t.va -= ry * jx * t.ii;
          const jy = (clamp((t.grab.y - t.y - ry) * 22, -2400, 2400) - t.vy - rx * t.va) / (t.im + rx * rx * t.ii) * .3;
          t.vy += jy * t.im; t.va += rx * jy * t.ii;
          t.va *= 1 - STEP * 3;
        }
        t.px = t.x; t.py = t.y; t.pa = t.a;
        t.x += t.vx * STEP; t.y += t.vy * STEP; t.a += t.va * STEP;
      }
      for (let i = 0; i < tracks.length; i++) for (let j = i + 1; j < tracks.length; j++) {
        const a = tracks[i], b = tracks[j];
        if (a.at === 'back' || b.at === 'back' || Math.hypot(a.x - b.x, a.y - b.y) > a.w + b.w + a.h) continue;
        into(a, b); into(b, a);
      }
      for (const t of tracks) if (t.at === 'loose') for (const [x, y] of corners(t)) {
        if (y > area.b) touch(t, null, x, y, 0, -1, y - area.b);
        if (y < area.t) touch(t, null, x, y, 0, 1, area.t - y);
        if (x < area.l) touch(t, null, x, y, 1, 0, area.l - x);
        if (x > area.r) touch(t, null, x, y, -1, 0, x - area.r);
      }
      for (const t of tracks) { t.vx = (t.x - t.px) / STEP; t.vy = (t.y - t.py) / STEP; t.va = clamp((t.a - t.pa) / STEP, -30, 30); }
      for (const { a, b, nx, ny, an, bn, speed } of hits) {
        const now = (a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny + a.va * an - (b ? b.va * bn : 0), want = -speed * .32;
        if (now >= want) continue;
        const f = (want - now) / (a.im + (b ? b.im : 0) + an * an * a.ii + (b ? bn * bn * b.ii : 0));
        a.vx += nx * f * a.im; a.vy += ny * f * a.im; a.va += an * f * a.ii;
        if (b) { b.vx -= nx * f * b.im; b.vy -= ny * f * b.im; b.va -= bn * f * b.ii; }
      }
      for (const t of tracks) {
        if (t.at === 'home' && (t.knocked || Math.hypot(t.x - t.homeX, t.y - t.homeY) > 13)) free(t);
        t.knocked = false;
      }
    }
    // Brush past and they rock; a real swipe takes them off the shelf.
    card.addEventListener('pointermove', e => {
      if (!running || !area || tracks.some(t => t.grab)) { finger = null; return; }
      const p = local(e.clientX, e.clientY), was = finger, dt = was ? Math.max(6, e.timeStamp - was.time) / 1000 : 1;
      finger = { ...p, time: e.timeStamp };
      if (!was || dt > .12) return;
      const vx = clamp((p.x - was.x) / dt, -2400, 2400), vy = clamp((p.y - was.y) / dt, -2400, 2400), hard = Math.hypot(vx, vy) > 1900;
      for (const t of tracks) {
        const dx = p.x - t.x, dy = p.y - t.y;
        if (t.at === 'back' || Math.abs(dx) > t.w || Math.abs(dy) > t.h + 3) continue;
        const f = hard ? .16 : .035;
        t.vx += vx * f; t.vy += vy * f; t.va += (dx * vy - dy * vx) * f * .00012 * (hard ? 1 : 2);
        if (hard) free(t);
        wake();
      }
    }, { passive: true });
    card.addEventListener('pointerleave', () => { finger = null; });

    function home() { for (const t of tracks) { t.x = t.homeX; t.y = t.homeY; t.a = t.vx = t.vy = t.va = t.wait = 0; t.at = 'home'; t.grab = null; } quiet = loose = left = 0; }
    scenes.push({
      el: shelf,
      measure() {
        const width = card.clientWidth * 1e4 + floor.offsetTop;
        if (area && seen === width) return;
        seen = width;
        area = { l: -shelf.offsetLeft, t: -shelf.offsetTop, r: card.clientWidth - shelf.offsetLeft, b: floor.offsetTop - shelf.offsetTop - 7 };
        for (const t of tracks) {
          t.w = t.el.offsetWidth / 2; t.h = t.el.offsetHeight / 2; t.homeX = t.el.offsetLeft + t.w; t.homeY = t.el.offsetTop + t.h;
          t.im = 1; t.ii = 3 / (t.w * t.w + t.h * t.h); // a flat bar
        }
        home();
      },
      start() { const t = tracks[0]; free(t); t.vy = -430; t.vx = 60; t.va = 5; },
      release() { for (const t of tracks) t.hold.release(); },
      stop() { this.release(); area = null; for (const t of tracks) { t.at = 'home'; t.grab = null; t.el.style.translate = t.el.style.rotate = ''; t.el.classList.remove('flung'); } },
      step(dt) {
        left = Math.min(left + dt, .04);
        while (left >= STEP) { left -= STEP; solve(); }
        const out = tracks.filter(t => t.at === 'loose'), held = tracks.some(t => t.grab);
        if (out.length && !held) {
          loose += dt;
          quiet = out.every(t => Math.hypot(t.vx, t.vy) < 26 && Math.abs(t.va) < .4) ? quiet + dt : 0;
          if (quiet > .9 || loose > 6) { out.forEach((t, i) => { t.at = 'back'; t.wait = i * .13; t.a = near(t.a); t.vx = t.vy = t.va = 0; }); quiet = loose = 0; }
        }
        let busy = out.length > 0 || held;
        for (const t of tracks) {
          const x = t.x - t.homeX, y = t.y - t.homeY;
          if (t.at === 'back' || Math.abs(x) + Math.abs(y) + Math.abs(t.a) * 60 > .3 || Math.abs(t.vx) + Math.abs(t.vy) > 3) busy = true;
          t.el.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
          t.el.style.rotate = t.a.toFixed(4) + 'rad';
          t.el.classList.toggle('flung', t.at !== 'home');
        }
        return busy;
      }
    });
  }

  // ---------------------------------------------------------------- headings: every letter on its own spring
  // The words stay the page's own text. They are only cut into letters while motion is on, and put back after.
  for (const heading of document.querySelectorAll('#hero-title, #watch-title, #player-title, .idea blockquote, #approach-title, #faq-title')) {
    const own = [...heading.childNodes], said = heading.textContent;
    let letters = [], cut = false, mouse = null;
    const area = heading.parentElement;

    function split(node) {
      for (const child of [...node.childNodes]) {
        if (child.nodeType !== Node.TEXT_NODE) { if (child.childNodes.length) { const copy = child.cloneNode(true); child.replaceWith(copy); split(copy); } continue; }
        const parts = document.createDocumentFragment();
        for (const word of child.data.split(/(\s+)/)) {
          if (!word.trim()) { parts.append(word); continue; }
          const box = document.createElement('span');
          box.className = 'word';
          box.setAttribute('aria-hidden', 'true'); // the whole line is the label, not letter by letter
          for (const sign of word) {
            const el = document.createElement('span');
            el.className = 'glyph';
            el.textContent = sign;
            box.append(el);
            letters.push({ el, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, wait: 0 });
          }
          parts.append(box);
        }
        child.replaceWith(parts);
      }
    }
    const scene = {
      el: heading,
      measure() {
        if (!cut) { cut = true; letters = []; split(heading); heading.setAttribute('aria-label', said.replace(/\s+/g, ' ').trim()); }
        const box = heading.getBoundingClientRect();
        for (const l of letters) l.el.style.transform = '';
        const at = letters.map(l => l.el.getBoundingClientRect());
        letters.forEach((l, i) => { l.homeX = at[i].left - box.left + at[i].width / 2; l.homeY = at[i].top - box.top + at[i].height / 2; });
      },
      start() { letters.forEach((l, i) => { l.wait = .01 + i * Math.min(.026, 1.1 / letters.length); }); },
      stop() {
        if (!cut) return;
        cut = false; letters = []; mouse = null;
        heading.replaceChildren(...own);
        heading.removeAttribute('aria-label');
      },
      release() { mouse = null; },
      step(dt) {
        let busy = false;
        letters.forEach((l, i) => {
          if (l.wait > 0 && (l.wait -= dt) <= 0) { l.vy -= 230; l.va += i % 2 ? 1.6 : -1.6; }
          const before = letters[i - 1], after = letters[i + 1];
          let fx = -210 * l.x - 10 * l.vx, fy = -210 * l.y - 10 * l.vy;
          for (const o of [before, after]) if (o && Math.abs(o.homeY - l.homeY) < 20) { fx += 46 * (o.x - l.x); fy += 46 * (o.y - l.y); }
          if (mouse) {
            const dx = l.homeX + l.x - mouse.x, dy = l.homeY + l.y - mouse.y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 120) ** 2;
            fx += (dx / d * 5200 + mouse.vx * 5) * f; fy += (dy / d * 5200 + mouse.vy * 5) * f;
            l.va += dx / d * f * 40 * dt;
          }
          l.vx += fx * dt; l.vy += fy * dt;
          l.x = clamp(l.x + l.vx * dt, -60, 60); l.y = clamp(l.y + l.vy * dt, -60, 60);
          l.va += (-190 * l.a - 11 * l.va) * dt;
          l.a = clamp(l.a + l.va * dt, -.9, .9);
          const live = l.wait > 0 || Math.abs(l.x) + Math.abs(l.y) + Math.abs(l.a) * 40 > .06 || Math.abs(l.vx) + Math.abs(l.vy) > 1.5;
          if (live) { busy = true; l.moved = true; l.el.style.transform = 'translate(' + l.x.toFixed(2) + 'px,' + l.y.toFixed(2) + 'px) rotate(' + l.a.toFixed(4) + 'rad)'; }
          else if (l.moved) { l.moved = false; l.x = l.y = l.a = l.vx = l.vy = l.va = 0; l.el.style.transform = ''; }
        });
        if (mouse) { mouse.vx *= Math.exp(-dt * 12); mouse.vy *= Math.exp(-dt * 12); }
        return busy;
      }
    };
    area.addEventListener('pointermove', e => {
      if (!running || !cut || e.pointerType === 'touch') return;
      const box = heading.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      const dt = mouse ? Math.max(8, e.timeStamp - mouse.time) / 1000 : 1;
      mouse = { x, y, time: e.timeStamp, vx: mouse ? clamp((x - mouse.x) / dt, -900, 900) : 0, vy: mouse ? clamp((y - mouse.y) / dt, -900, 900) : 0 };
      wake();
    }, { passive: true });
    area.addEventListener('pointerleave', () => { mouse = null; });
    heading.addEventListener('pointerup', e => {
      if (!running || !cut || e.button !== 0) return;
      const box = heading.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      for (const l of letters) {
        const dx = l.homeX - x, dy = l.homeY - y, d = Math.hypot(dx, dy) || 1, f = Math.exp(-d / 150);
        l.vx += dx / d * 620 * f; l.vy += dy / d * 620 * f - 160 * f; l.va += (dx > 0 ? 7 : -7) * f;
      }
      wake();
    });
    new ResizeObserver(() => { if (running && cut && scene.visible) scene.measure(); }).observe(heading);
    scenes.push(scene);
  }

  // Buttons lean towards the pointer and spring back. Not the ones that are switched off.
  if (matchMedia('(hover: hover)').matches) for (const el of document.querySelectorAll('.header-cta, .hero .button, .mystery-action')) {
    const b = { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0 };
    el.classList.add('magnet');
    el.addEventListener('pointermove', e => {
      if (!running) return;
      const box = el.getBoundingClientRect();
      b.toX = (e.clientX - box.left - box.width / 2) * .22; b.toY = (e.clientY - box.top - box.height / 2) * .34;
      wake();
    }, { passive: true });
    el.addEventListener('pointerleave', () => { b.toX = b.toY = 0; wake(); });
    scenes.push({
      el, measure() {}, start() {}, release() { b.toX = b.toY = 0; },
      stop() { b.x = b.y = b.vx = b.vy = b.toX = b.toY = 0; el.style.translate = ''; },
      step(dt) {
        b.vx += (320 * (b.toX - b.x) - 17 * b.vx) * dt; b.vy += (320 * (b.toY - b.y) - 17 * b.vy) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const busy = Math.abs(b.toX - b.x) + Math.abs(b.toY - b.y) + (Math.abs(b.vx) + Math.abs(b.vy)) * .05 > .05;
        el.style.translate = busy || b.toX || b.toY ? b.x.toFixed(2) + 'px ' + b.y.toFixed(2) + 'px' : '';
        return busy;
      }
    });
  }

  // ---------------------------------------------------------------- the pile at the end: rigid bodies
  // Records, coins of DnB Koala and the Power Pets, knobs and baubles. Grab one, throw it, or tap to pop it. Eight small steps a frame, each
  // solving where things are and reading the speed back from that, which is what lets a heap come to rest.
  const footer = one(document, '.site-footer');
  if (footer) {
    const box = document.createElement('div');
    box.className = 'pile';
    box.setAttribute('aria-hidden', 'true');
    footer.before(box);
    const sheet = layer('pile-canvas', box, false), KOALAS = ['mixing', 'focused', 'gaming', 'sideeye'];
    // The Power Pets, in the order they sit on power-pets.webp, each with the glow and the dark of its coin.
    const PETS = [['#ff9a4d', '#5a1710'], ['#3fae66', '#04180f'], ['#c79bff', '#3f2378'], ['#8fa2ff', '#171c4c'], ['#2f9ad6', '#04142f'], ['#d8f1ff', '#2560a8'],
      ['#ffd66b', '#6b4408'], ['#ffc27a', '#8a3b1c'], ['#6fe0cb', '#0b4141'], ['#ff8fa6', '#6b1733'], ['#b08cff', '#2f1c62']], PET = 176;
    const LABELS = [['#ff506c', '#ffe4a2'], ['#65f5ca', '#083b33'], ['#ffce66', '#5b2413'], ['#c18aff', '#2a1748'], ['#7da6ff', '#10214a']];
    let bodies = [], w = 0, h = 0, left = 0, quiet = 0, grab = null, cast = null;
    const G = 1900, SUBS = 8, STEP = 1 / 480;

    function sprite(r, draw) {
      const c = document.createElement('canvas'), s = sheet.scale, size = Math.ceil((r + 3) * 2);
      c.width = c.height = Math.ceil(size * s);
      const g = c.getContext('2d');
      g.setTransform(s, 0, 0, s, c.width / 2, c.height / 2);
      draw(g, r);
      return { c, size: c.width / s };
    }
    const disc = (g, r, fill) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = fill; g.fill(); };
    const ring = (g, r, line, colour) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = line; g.strokeStyle = colour; g.stroke(); };
    // Each thing is two pictures: the part that turns, and the light on it, which stays where the lamp is.
    const MAKE = {
      record(g, r, [label, ink]) {
        disc(g, r, '#14101d');
        for (let i = r * .42; i < r * .97; i += 2.6) ring(g, i, .7, '#ffffff14');
        disc(g, r * .36, label);
        ring(g, r * .36, 1.2, '#ffe4a2');
        g.fillStyle = ink;
        g.fillRect(-r * .2, -r * .24, r * .4, r * .07);
        g.fillRect(-r * .13, r * .15, r * .26, r * .045);
        disc(g, Math.max(1.6, r * .05), '#0b1119');
      },
      knob(g, r) {
        g.beginPath();
        for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, k = r * (i % 4 < 2 ? 1 : .955); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
        g.fillStyle = '#3a3342'; g.fill();
        disc(g, r * .78, '#1d1923');
        ring(g, r * .78, 1.5, '#6d6376');
        g.fillStyle = '#ffda78';
        g.beginPath(); g.roundRect(-r * .055, -r * .7, r * .11, r * .42, r * .05); g.fill();
      },
      bauble(g, r, [colour]) {
        disc(g, r, colour);
        g.save();
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
        g.fillStyle = '#ffffff3d'; g.fillRect(-r, -r * .16, r * 2, r * .32);
        g.fillStyle = '#ffe79f';
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * r * .42, 0, r * .085, 0, TAU); g.fill(); }
        g.restore();
      },
      coin(g, r, _, who) {
        disc(g, r, '#ffce66');
        ring(g, r - 1.5, 2, '#fff1bd');
        const back = g.createRadialGradient(0, -r * .1, r * .1, 0, 0, r * .9);
        back.addColorStop(0, who.back[0]); back.addColorStop(1, who.back[1]);
        disc(g, r * .86, back);
        if (who.img.naturalWidth) {
          g.save();
          g.beginPath(); g.arc(0, 0, r * .86, 0, TAU); g.clip();
          g.imageSmoothingQuality = 'high';
          if (who.at === undefined) g.drawImage(who.img, -r * .9, -r * .9, r * 1.8, r * 1.8);
          else g.drawImage(who.img, who.at % 4 * PET, Math.floor(who.at / 4) * PET, PET, PET, -r * .87, -r * .87, r * 1.74, r * 1.74);
          g.restore();
        }
      }
    };
    const LIGHT = {
      record(g, r) {
        const shine = g.createConicGradient(-2.5, 0, 0);
        for (const [at, a] of [[0, 0], [.07, .3], [.15, 0], [.5, 0], [.57, .2], [.65, 0], [1, 0]]) shine.addColorStop(at, 'rgba(220,230,255,' + a + ')');
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.arc(0, 0, r * .38, 0, TAU, true);
        g.fillStyle = shine; g.fill();
        ring(g, r - .6, 1.2, '#ffffff38');
      },
      ball(g, r) {
        const s = g.createRadialGradient(-r * .36, -r * .42, r * .04, 0, 0, r);
        s.addColorStop(0, '#ffffffd9'); s.addColorStop(.2, '#ffffff38'); s.addColorStop(.55, '#ffffff00'); s.addColorStop(1, '#0a040f8c');
        disc(g, r, s);
      },
      coin(g, r) { const s = g.createLinearGradient(-r, -r, r, r); s.addColorStop(0, '#ffffff40'); s.addColorStop(.45, '#ffffff00'); s.addColorStop(1, '#0a040f55'); disc(g, r, s); }
    };
    function picture(b) {
      b.skin = sprite(b.r, (g, r) => MAKE[b.kind](g, r, b.colour, b.who));
      b.light = sprite(b.r, (g, r) => LIGHT[{ record: 'record', coin: 'coin' }[b.kind] || 'ball'](g, r));
    }
    function fill() {
      const base = clamp(w / 24, 24, 46), count = Math.round(clamp(w * h / (base * base * 9.6), 12, 34));
      let coins = 0;
      bodies = Array.from({ length: count }, (_, i) => {
        const kind = i % 7 === 3 ? 'knob' : i % 3 === 1 ? 'coin' : i % 5 === 2 ? 'bauble' : 'record';
        const r = base * { record: rand(.92, 1.3), coin: rand(.86, 1.1), knob: rand(.6, .8), bauble: rand(.46, .66) }[kind];
        const b = { kind, r, colour: LABELS[(i + Math.floor(i / 5)) % LABELS.length], who: kind === 'coin' ? cast[coins++ % cast.length] : null, held: false, fresh: true,
          x: rand(r, w - r), y: -r - 40 - i * 46, a: rand(0, TAU), vx: rand(-90, 90), vy: 0, va: rand(-3, 3) };
        b.im = 1 / (r * r); b.ii = 2 * b.im / (r * r); // a disc: half m r squared
        picture(b);
        return b;
      });
      quiet = 0;
    }
    const contacts = [];
    // a against b, or against a wall when b is null; n points from b to a.
    function touch(a, b, nx, ny, deep) {
      const wa = a.im, wb = b ? b.im : 0, push = deep / (wa + wb);
      const speed = (a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny;
      a.x += nx * push * wa; a.y += ny * push * wa;
      if (b) { b.x -= nx * push * wb; b.y -= ny * push * wb; }
      // Grip: undo the slip since the last step, unless it is more than friction can hold.
      const tx = -ny, ty = nx, ra = -a.r, rb = b ? b.r : 0;
      const slip = (a.x - a.px - (b ? b.x - b.px : 0)) * tx + (a.y - a.py - (b ? b.y - b.py : 0)) * ty + (a.a - a.pa) * ra - (b ? (b.a - b.pa) * rb : 0);
      const wt = wa + wb + ra * ra * a.ii + (b ? rb * rb * b.ii : 0), hold = clamp(slip / wt, -push * .38, push * .38);
      a.x -= tx * hold * wa; a.y -= ty * hold * wa; a.a -= hold * ra * a.ii;
      if (b) { b.x += tx * hold * wb; b.y += ty * hold * wb; b.a += hold * rb * b.ii; }
      if (speed < -130) contacts.push({ a, b, nx, ny, speed });
    }
    function solve() {
      contacts.length = 0;
      for (const b of bodies) {
        if (b.held) {
          const pull = 16, max = 2600;
          b.vx = clamp((grab.x - grab.offX - b.x) * pull, -max, max); b.vy = clamp((grab.y - grab.offY - b.y) * pull, -max, max);
          b.va *= Math.exp(-STEP * 5);
        } else { b.vy += G * STEP; b.vx *= Math.exp(-STEP * .12); b.va *= Math.exp(-STEP * .5); }
        b.px = b.x; b.py = b.y; b.pa = b.a;
        b.x += b.vx * STEP; b.y += b.vy * STEP; b.a += b.va * STEP;
        if (b.fresh && b.y > b.r) b.fresh = false;
      }
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j], reach = a.r + b.r, dx = a.x - b.x, dy = a.y - b.y;
          if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
          const d = Math.hypot(dx, dy);
          if (d < reach) d > .001 ? touch(a, b, dx / d, dy / d, reach - d) : touch(a, b, 0, -1, reach);
        }
        if (a.y > h - a.r) touch(a, null, 0, -1, a.y - h + a.r);
        if (a.x < a.r) touch(a, null, 1, 0, a.r - a.x);
        if (a.x > w - a.r) touch(a, null, -1, 0, a.x - w + a.r);
        if (!a.fresh && a.y < a.r) touch(a, null, 0, 1, a.r - a.y);
      }
      for (const b of bodies) { b.vx = (b.x - b.px) / STEP; b.vy = (b.y - b.py) / STEP; b.va = (b.a - b.pa) / STEP; }
      for (const { a, b, nx, ny, speed } of contacts) {
        const now = (a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny, want = -speed * .34;
        if (now >= want) continue;
        const j = (want - now) / (a.im + (b ? b.im : 0));
        a.vx += nx * j * a.im; a.vy += ny * j * a.im;
        if (b) { b.vx -= nx * j * b.im; b.vy -= ny * j * b.im; }
      }
    }
    function draw() {
      const g = sheet.ctx;
      g.clearRect(0, 0, w, h);
      for (const b of bodies) {
        if (b.y < -b.r) continue;
        const s = b.skin.size, l = b.light.size;
        g.save();
        g.translate(b.x, b.y);
        if (b.held) { g.shadowColor = '#ffbe5eaa'; g.shadowBlur = 26 * sheet.scale; }
        g.save(); g.rotate(b.a); g.drawImage(b.skin.c, -s / 2, -s / 2, s, s); g.restore();
        g.shadowColor = 'transparent';
        g.drawImage(b.light.c, -l / 2, -l / 2, l, l);
        g.restore();
      }
    }
    const under = e => {
      const r = sheet.el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      // The nearest one, with more room round it for a fingertip than for a mouse.
      let body, best = e.pointerType === 'touch' ? 16 : 3;
      for (const b of bodies) { const off = Math.hypot(b.x - x, b.y - y) - b.r; if (off < best) { best = off; body = b; } }
      return { x, y, body };
    };
    let aim = null;
    const hands = holdable(sheet.el, {
      can: e => !!(aim = under(e)).body,
      down() {
        const f = aim;
        grab = { body: f.body, x: f.x, y: f.y, offX: f.x - f.body.x, offY: f.y - f.body.y };
        grab.body.held = true;
        quiet = 0;
      },
      move(p) { const r = sheet.el.getBoundingClientRect(); grab.x = p.x - r.left; grab.y = p.y - r.top; quiet = 0; },
      up(p, tap) {
        const b = grab.body;
        b.held = false; grab = null; quiet = 0;
        if (!tap) { b.vx = clamp(p.vx, -2400, 2400); b.vy = clamp(p.vy, -2400, 2400); return; }
        // A tap pops it, and gives its neighbours a nudge.
        b.vy = -1050; b.vx += rand(-160, 160); b.va += rand(-9, 9);
        for (const o of bodies) if (o !== b) {
          const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 190);
          o.vx += dx / d * 520 * f; o.vy += dy / d * 260 * f - 300 * f;
        }
      }
    });
    // A finger on one of them is throwing it, not scrolling the page. Anywhere else in the pile still scrolls.
    for (const type of ['touchstart', 'touchmove']) sheet.el.addEventListener(type, e => { if (grab && e.cancelable) e.preventDefault(); }, { passive: false });
    sheet.el.addEventListener('pointermove', e => { if (running && !grab) sheet.el.style.cursor = under(e).body ? 'grab' : ''; }, { passive: true });
    let was = window.scrollY, when = 0, pace = 0;
    window.addEventListener('scroll', () => {
      const now = performance.now(), dt = Math.max(8, now - when) / 1000, speed = dt > .2 ? 0 : (window.scrollY - was) / dt, jerk = clamp(speed - pace, -3200, 3200);
      was = window.scrollY; when = now; pace = speed;
      if (!running || !scene.visible || Math.abs(jerk) < 300) return;
      for (const b of bodies) if (!b.held && !b.fresh) { b.vy -= Math.abs(jerk) * rand(.03, .1); b.vx += rand(-.03, .03) * jerk; }
      quiet = 0;
      wake();
    }, { passive: true });

    const scene = {
      el: box,
      measure() {
        const nw = box.clientWidth, nh = box.clientHeight;
        if (nw === w && nh === h && bodies.length) return;
        w = nw; h = nh;
        sheet.size(w, h);
        if (!cast) { // the koala always, and the others in a new order each visit
          const load = src => {
            const img = new Image();
            img.onload = () => { for (const b of bodies) if (b.kind === 'coin' && b.who.img === img) picture(b); quiet = 0; wake(); };
            img.src = src;
            return img;
          };
          const pets = load('./power-pets.webp');
          cast = PETS.map((back, at) => ({ img: pets, at, back }));
          for (let i = cast.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cast[i], cast[j]] = [cast[j], cast[i]]; }
          cast.splice(Math.floor(rand(0, 3)), 0, { img: load('./koala-' + KOALAS[Math.floor(Math.random() * KOALAS.length)] + '.webp'), back: ['#17222f', '#17222f'] });
        }
        hands.release();
        fill();
      },
      start() {},
      release() { hands.release(); },
      stop() { hands.release(); bodies = []; },
      step(dt) {
        left = Math.min(left + dt, SUBS * STEP * 2.5);
        while (left >= STEP) { left -= STEP; solve(); }
        draw();
        const moving = bodies.some(b => b.held || b.fresh || Math.abs(b.vx) + Math.abs(b.vy) > 9 || Math.abs(b.va) > .12);
        quiet = moving ? 0 : quiet + dt;
        return quiet < .6;
      }
    };
    new ResizeObserver(() => { if (running && scene.visible) { scene.measure(); wake(); } }).observe(box);
    scenes.push(scene);
  }

  // ---------------------------------------------------------------- one clock for all of it
  function wake() {
    if (running && !frame && !document.hidden && scenes.some(s => s.visible)) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    // Up to about 120 pictures a second; a faster screen skips some.
    if (last && now - last < 7.5) { wake(); return; }
    const dt = Math.min(.04, (now - (last || now)) / 1000);
    last = now;
    let more = false;
    for (const s of scenes) if (s.visible && running && s.step(dt, now)) more = true;
    if (more) wake(); else last = 0;
  }
  const watcher = new IntersectionObserver(entries => {
    for (const e of entries) {
      const s = scenes.find(x => x.el === e.target), was = s.visible;
      s.visible = e.isIntersecting;
      if (s.visible && !was && running) { s.measure(); if (!s.greeted) { s.greeted = true; s.start(); } }
    }
    wake();
  }, { rootMargin: '-88px 0px 0px' }); // what is only behind the header is out of sight
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) for (const s of scenes) s.release(); else wake();
  });

  function syncMotion() {
    const go = !heroArt.classList.contains('is-paused');
    if (go === running && syncMotion.done) return;
    syncMotion.done = true;
    running = go;
    last = 0;
    document.documentElement.classList.toggle('physics', running);
    intro.classList.toggle('vinyl-active', running);
    heroArt.classList.toggle('vinyl-active', running);
    for (const container of [trim, booth.hidden]) container.setAttribute('aria-hidden', String(!running));
    for (const s of scenes) {
      for (const el of s.focusable || []) el.tabIndex = running ? 0 : -1;
      if (!running) s.stop();
      else if (s.visible) { s.measure(); s.greeted = true; s.start(); }
    }
    wake();
  }
  for (const s of scenes) { s.visible = false; watcher.observe(s.el); }
  // A resized window or a turned phone moves the cards, so what is drawn on them is measured again.
  const resized = new ResizeObserver(() => { for (const s of scenes) if (s.visible && running && s.el.closest('.feature')) s.measure(); wake(); });
  for (const s of scenes) if (s.el.closest('.feature')) resized.observe(s.el.closest('.feature'));
  new MutationObserver(syncMotion).observe(motionToggle, { attributes: true, attributeFilter: ['aria-pressed'] });
  syncMotion();
}
installPhysics();

// The mailing list. Without this the form still works: it opens the answer as a page.
for (const form of document.querySelectorAll('.tell-me')) {
  const note = form.querySelector('.tell-me-note'), button = form.querySelector('button');
  const tell = (text, kind) => { note.textContent = text; note.className = `tell-me-note ${kind}`; };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    try {
      const answer = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { Accept: 'application/json' }, credentials: 'omit' });
      const { ok, text } = await answer.json();
      tell(text, ok ? 'is-good' : 'is-bad');
      if (ok) form.reset();
    } catch { tell('That did not go through. Please try again in a while.', 'is-bad'); }
    button.disabled = false;
  });
}
