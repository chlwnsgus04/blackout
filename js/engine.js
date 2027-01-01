// 전투 장면: 배경, 주인공, 설비 기계, 효과, 카메라.
// 움직임은 스프링과 관절 역운동학(IK), 발 디딤 계산으로 만들어 동작 사이가 이어집니다.
const Engine = (() => {
  const TAU = Math.PI * 2, H = 560, GY = 474;
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ez = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t, 0, 1)) ** 3, inn = t => clamp(t, 0, 1) ** 2.4;
  const R = Math.random, rr = (a, b) => a + R() * (b - a);
  const { grad, rnd } = Machines;
  let cv, c, LA, a, LB, b, W = 1000, K = 1, scene, far, mid, near, sky, t = 0, dtReal = 0, running = false, raf = 0, last = 0;
  let parts = [], rain = [], texts = [], queue = [], flash = 0, flashC = '200,40,20', stop = 0, slow = 1, slowT = 0, light = 0, letter = 0, letterT = 0;
  const cam = { x: 0, z: 1, y: 0, zt: 1, trauma: 0, off: 0, offT: 0 };
  const SCENES = {
    yard: { sky: ['#1b2724', '#7f958c'], far: '#566a63', mid: '#2b3733', gr: ['#2a3430', '#0c100f'], rim: '#cfe0d7', props: ['tower', 'hut', 'tower', 'pole'] },
    trans: { sky: ['#201f19', '#96886a'], far: '#6a6350', mid: '#353026', gr: ['#322e24', '#100e0a'], rim: '#f0dcae', props: ['trafo', 'tower', 'trafo', 'pole'] },
    cap: { sky: ['#17232c', '#6f8f9d'], far: '#4d6674', mid: '#25323b', gr: ['#26343c', '#0a0f12'], rim: '#cbe6f2', props: ['tank', 'tower', 'tank', 'hut'] },
    reg: { sky: ['#251b1a', '#a07866'], far: '#6d5048', mid: '#35241f', gr: ['#33241f', '#100a09'], rim: '#ffd3ba', props: ['dish', 'tower', 'hut', 'pole'] },
    final: { sky: ['#1d0a07', '#a33a22'], far: '#5f2013', mid: '#2e100a', gr: ['#2b0f09', '#0c0403'], rim: '#ff9b78', props: ['tower', 'dish', 'tower', 'trafo'], ember: 1 },
  };
  // ---------- 배경 ----------
  const TW = 2400;
  const mk = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
  function lattice(g, x, y, h, w, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .12, y - h); g.moveTo(x + w, y); g.lineTo(x + w * .12, y - h);
    const n = 10; for (let i = 0; i < n; i++) { const A = i / n, B = (i + 1) / n, p = w * (1 - .88 * A), q = w * (1 - .88 * B); g.moveTo(x - p, y - h * A); g.lineTo(x + q, y - h * B); g.moveTo(x + p, y - h * A); g.lineTo(x - q, y - h * B); g.moveTo(x - q, y - h * B); g.lineTo(x + q, y - h * B); }
    g.moveTo(x, y - h); g.lineTo(x, y - h * 1.14); g.stroke(); g.fillStyle = col; for (const k of [.62, .8]) for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * w * .5, y - h * k, w * .13, w * .28, d * .3, 0, TAU); g.fill(); }
  }
  const PROP = {
    tower: (g, x, y, col) => lattice(g, x, y, 390, 60, col, 4.5),
    pole: (g, x, y, col) => { g.fillStyle = col; g.fillRect(x - 6, y - 300, 12, 300); g.fillRect(x - 70, y - 282, 140, 9); g.fillRect(x - 52, y - 246, 104, 7); for (const d of [-62, -30, 30, 62]) g.fillRect(x + d - 4, y - 300, 8, 18); g.fillRect(x + 10, y - 220, 34, 50); },
    hut: (g, x, y, col, lit) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 150, y); g.lineTo(x - 150, y - 128); g.lineTo(x - 96, y - 140); g.lineTo(x - 70, y - 120); g.lineTo(x + 20, y - 150); g.lineTo(x + 150, y - 138); g.lineTo(x + 150, y); g.fill(); g.fillRect(x + 60, y - 210, 7, 80); g.beginPath(); g.ellipse(x + 50, y - 206, 32, 19, -.5, 0, TAU); g.fill(); g.fillStyle = lit; for (let i = 0; i < 4; i++) g.fillRect(x - 122 + i * 62, y - 96, 30, 22); g.fillStyle = col; for (let i = 0; i < 4; i++) g.fillRect(x - 109 + i * 62, y - 98, 4, 28); },
    trafo: (g, x, y, col, lit) => { g.fillStyle = col; g.fillRect(x - 80, y - 130, 160, 120); for (let i = 0; i < 7; i++) g.fillRect(x - 110 + i * 5, y - 108, 3, 90), g.fillRect(x + 82 + i * 5, y - 108, 3, 90); g.fillRect(x - 96, y - 14, 192, 14); g.beginPath(); g.ellipse(x + 10, y - 176, 62, 16, 0, 0, TAU); g.fill(); g.fillRect(x + 40, y - 176, 7, 46); for (const d of [-54, -20, 14]) { for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + d, y - 136 - i * 11, 11 - i, 4, 0, 0, TAU); g.fill(); } g.fillRect(x + d - 2, y - 210, 4, 74); } g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); for (const d of [-54, -20, 14]) { g.moveTo(x + d, y - 210); g.quadraticCurveTo(x + d + 120, y - 190, x + d + 260, y - 330); } g.stroke(); g.fillStyle = lit; g.fillRect(x - 60, y - 100, 20, 12); },
    tank: (g, x, y, col, lit) => { g.fillStyle = col; for (const [d, h, w] of [[-90, 190, 66], [-14, 240, 74], [68, 170, 60]]) { g.beginPath(); g.roundRect(x + d, y - h, w, h, [18, 18, 0, 0]); g.fill(); g.fillRect(x + d + w * .3, y - h - 22, 7, 24); g.fillRect(x + d + w * .6, y - h - 16, 7, 18); } g.strokeStyle = lit; g.lineWidth = 1.5; for (const [d, h, w] of [[-90, 190, 66], [-14, 240, 74], [68, 170, 60]]) for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x + d, y - h * i / 4); g.lineTo(x + d + w, y - h * i / 4); g.stroke(); } },
    dish: (g, x, y, col) => { g.fillStyle = col; g.fillRect(x - 64, y - 90, 128, 90); g.fillRect(x - 10, y - 180, 20, 100); g.beginPath(); g.ellipse(x - 6, y - 232, 104, 52, -.42, 0, TAU); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 60, y - 200); g.lineTo(x - 50, y - 320); g.lineTo(x + 60, y - 286); g.stroke(); },
  };
  function wrap(x, w, fn) { fn(x); if (x < w) fn(x + TW); if (x > TW - w) fn(x - TW); }
  function setScene(id) {
    scene = SCENES[id] || SCENES.yard; scene.id = id; const s = scene, rd = rnd(77 + id.length * 991);
    sky = mk(64, H); let g = sky.getContext('2d'); g.fillStyle = grad(g, 0, 0, 0, GY, [[0, s.sky[0]], [.55, s.sky[0]], [1, s.sky[1]]]); g.fillRect(0, 0, 64, H);
    far = mk(TW, H); g = far.getContext('2d');
    for (let i = 0; i < 9; i++) { const x = (i + rd() * .7) * TW / 9; wrap(x, 60, X => lattice(g, X, 440, 130 + rd() * 0 + i % 3 * 50, 18 + i % 2 * 8, s.far, 1.7)); }
    for (let x = 0; x < TW;) { const w = 30 + rd() * 70, h = 24 + rd() * 90; g.fillStyle = s.far; g.fillRect(x, 440 - h, Math.min(w, TW - x), h + 30); if (rd() > .5) g.fillRect(x + w * .4, 440 - h - 22, 3, 24); x += w + rd() * 16; }
    g.fillStyle = grad(g, 0, 300, 0, 450, [[0, s.sky[1] + '00'], [1, s.sky[1] + 'dd']]); g.fillRect(0, 290, TW, 190);
    mid = mk(TW, H); g = mid.getContext('2d'); const lit = s.sky[1] + 'aa';
    s.props.forEach((p, i) => wrap((i + .35 + rd() * .25) * TW / 4, 300, X => PROP[p](g, X, 446, s.mid, lit)));
    g.fillStyle = s.mid; for (let i = 0; i < 30; i++) { const x = rd() * TW, w = 30 + rd() * 90, h = 8 + rd() * 26; wrap(x, 130, X => { g.beginPath(); g.moveTo(X, 450); g.lineTo(X + w * .2, 450 - h); g.lineTo(X + w * .55, 450 - h * .6); g.lineTo(X + w * .8, 450 - h * .9); g.lineTo(X + w, 450); g.fill(); }); }
    g.strokeStyle = s.mid; g.lineWidth = 2.2; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(k * 600, 120 + i * 18); g.quadraticCurveTo(k * 600 + 300, 210 + i * 24, k * 600 + 600, 120 + i * 18); g.stroke(); }
    // 철조망
    g.strokeStyle = s.mid; g.lineWidth = 1; g.globalAlpha = .55; for (let x = 0; x < TW; x += 12) { g.beginPath(); g.moveTo(x, 446); g.lineTo(x + 34, 394); g.moveTo(x + 34, 446); g.lineTo(x, 394); g.stroke(); } g.globalAlpha = 1; g.lineWidth = 3; for (let x = 0; x < TW; x += 150) { g.beginPath(); g.moveTo(x, 448); g.lineTo(x, 384); g.stroke(); }
    near = mk(TW, H); g = near.getContext('2d'); g.fillStyle = grad(g, 0, 440, 0, H, [[0, s.gr[0]], [1, s.gr[1]]]); g.fillRect(0, 440, TW, H - 440);
    for (let i = 0; i < 500; i++) { const x = rd() * TW, y = 444 + rd() * 116; g.fillStyle = i % 2 ? '#ffffff0a' : '#00000022'; g.fillRect(x, y, 2 + rd() * 26, 1 + rd() * 1.6); }
    for (let i = 0; i < 26; i++) { const x = rd() * TW, y = 458 + rd() * 90, w = 40 + rd() * 130; wrap(x, 180, X => { g.fillStyle = s.sky[1] + '40'; g.beginPath(); g.ellipse(X, y, w, 3 + (y - 450) * .09, 0, 0, TAU); g.fill(); g.fillStyle = s.rim + '22'; g.beginPath(); g.ellipse(X - w * .1, y - 1, w * .6, 1.2, 0, 0, TAU); g.fill(); }); }
    g.strokeStyle = '#05080799'; g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { let x = rd() * TW, y = 448 + rd() * 90; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rd() * 30 - 8; y += rd() * 9 - 2; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = s.gr[1]; for (let i = 0; i < 44; i++) { const x = rd() * TW, y = 520 + rd() * 40, A = 8 + rd() * 24; wrap(x, 60, X => { g.beginPath(); g.moveTo(X, y); g.lineTo(X + A * .5, y - A * .7); g.lineTo(X + A * 1.5, y - A * .3); g.lineTo(X + A * 1.8, y); g.fill(); }); }
    rain = []; const n = RM ? 0 : scene.ember ? 60 : 170; for (let i = 0; i < n; i++) rain.push({ x: R(), y: R() * H, z: .4 + R() * .9 });
  }
  // ---------- 도형 ----------
  function limb(g, x1, y1, x2, y2, w1, w2, col, hi) {
    const d = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(d), ny = Math.cos(d), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, m = (w1 + w2) / 2 * 1.1;
    g.fillStyle = col; g.beginPath(); g.moveTo(x1 + nx * w1, y1 + ny * w1); g.quadraticCurveTo(mx + nx * m, my + ny * m, x2 + nx * w2, y2 + ny * w2); g.arc(x2, y2, w2, d + Math.PI / 2, d - Math.PI / 2, true); g.quadraticCurveTo(mx - nx * m, my - ny * m, x1 - nx * w1, y1 - ny * w1); g.arc(x1, y1, w1, d - Math.PI / 2, d + Math.PI / 2, true); g.fill();
    if (hi) { const s = ny < 0 || (ny === 0 && nx > 0) ? 1 : -1, o = .45; g.strokeStyle = hi; g.lineWidth = m * .5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1 + nx * w1 * o * s, y1 + ny * w1 * o * s); g.lineTo(x2 + nx * w2 * o * s, y2 + ny * w2 * o * s); g.stroke(); }
  }
  function ik(ax, ay, bx, by, l1, l2, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01; const D = clamp(d, Math.abs(l1 - l2) + 1, l1 + l2 - .5); bx = ax + dx / d * D; by = ay + dy / d * D; const A = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), th = Math.atan2(dy, dx) + A * bend; return [ax + Math.cos(th) * l1, ay + Math.sin(th) * l1, bx, by]; }
  class Foot { // 바닥에 고정되어 있다가 몸이 멀어지면 한 걸음 내딛습니다.
    constructor(x) { this.x = x; this.y = 0; this.t = 1; this.r = 0; }
    step(dt, want, v, other, o) {
      const sp = Math.abs(v), dur = clamp(95 / (sp + 1), .075, o.dur || .26);
      if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.d); this.b = want + v * this.d * .55; this.x = lerp(this.a, this.b, ez(this.t)); this.y = Math.sin(Math.PI * this.t) * (o.lift + Math.min(26, sp * .03)); this.r = Math.sin(Math.PI * this.t) * (v > 0 ? .7 : -.35); if (this.t >= 1) { this.y = this.r = 0; o.land && o.land(this.x); } }
      else { const e = Math.abs(want - this.x); if (e > o.th && (!other || other.t >= .6 || e > o.th * 3)) { this.a = this.x; this.b = want; this.t = 0; this.d = dur; } }
    }
  }
  // ---------- 주인공 ----------
  const ST = { hx: 0, hy: 111, ln: .17, tw: .2, hd: 0, lx: 52, ly: 0, rx: 27, ry: 4, air: 0, fa: 42, ba: -40, sq: 0 };
  const POSE = {
    stand: { ln: .02, tw: .35, lx: 12, ly: 76, rx: -6, ry: 80, hy: 117, fa: 16, ba: -18 }, run: { ln: .34, tw: .3, lx: 34, ly: 26, rx: -14, ry: 40, hy: 108, fa: 20, ba: -20 },
    hurt: { ln: -.44, hd: -.45, lx: 62, ly: 20, rx: 38, ry: 34, hy: 101, hx: -14 }, brace: { ln: .05, lx: 30, ly: -26, rx: 26, ry: -22, hy: 102, hx: -6 }, down: { ln: .85, hd: .5, lx: 40, ly: 66, rx: 6, ry: 70, hy: 56, fa: 44, ba: -52 },
  };
  // 1~4번 키의 네 가지 타격. [시각, 자세]
  const MOVES = [
    [[.0, {}], [.15, { ln: .02, tw: .5, lx: 22, ly: -6, hy: 103, hx: -8 }], [.3, { ln: .4, tw: -.25, lx: 92, ly: -12, rx: 16, ry: -18, hy: 103, hx: 12 }], [.42, { ln: .38, tw: -.2, lx: 90, ly: -10, rx: 16, ry: -18, hy: 104, hx: 12 }], [.62, {}]],
    [[.0, {}], [.16, { ln: -.04, tw: -.35, rx: -22, ry: 2, lx: 50, ly: -14, hy: 101, hx: -14 }], [.3, { ln: .5, tw: 1.15, rx: 90, ry: -10, lx: 18, ly: -18, hy: 99, hx: 20, ba: -54 }], [.44, { ln: .52, tw: 1.1, rx: 88, ry: -6, lx: 18, ly: -18, hy: 100, hx: 20, ba: -54 }], [.68, {}]],
    [[.0, {}], [.16, { ln: -.02, tw: -.55, rx: -46, ry: -8, lx: 40, ly: -18, hy: 97, hx: -10 }], [.24, { ln: .22, tw: .4, rx: 26, ry: -58, lx: 24, ly: -14, hy: 101, hx: 8 }], [.31, { ln: .42, tw: 1.3, rx: 76, ry: -26, lx: 8, ly: -8, hy: 102, hx: 18 }], [.45, { ln: .46, tw: 1.5, rx: 52, ry: 14, lx: 4, ly: -6, hy: 101, hx: 18 }], [.7, {}]],
    [[.0, {}], [.17, { ln: .52, tw: -.1, rx: 0, ry: 58, lx: 30, ly: -6, hy: 80, hx: -4 }], [.3, { ln: .02, tw: 1, rx: 60, ry: -52, lx: 16, ly: -6, hy: 117, hx: 20 }], [.45, { ln: -.1, tw: 1.1, rx: 46, ry: -92, lx: 14, ly: 0, hy: 118, hx: 18 }], [.72, {}]]];
  const SMASH = [[.0, {}], [.18, { ln: .42, tw: -.5, rx: -40, ry: 24, lx: 34, ly: 4, hy: 76, hx: -12 }], [.32, { ln: .05, tw: -.8, rx: -44, ry: -58, lx: 60, ly: -30, hy: 112, air: 74, fa: 34, ba: -30 }], [.44, { ln: .78, tw: 1.4, rx: 92, ry: 14, lx: -6, ly: 10, hy: 96, air: 26, hx: 22, ba: -60 }], [.62, { ln: .7, tw: 1.3, rx: 78, ry: 44, lx: -4, ly: 14, hy: 82, hx: 20, fa: 56, ba: -58 }], [.9, {}]];
  const hero = { on: true, x: 0, home: 0, v: 0, p: { ...ST }, pv: {}, ff: new Foot(42), bf: new Foot(-40), mood: 'fight', act: null, ant: 0, antV: 0, coat: 0, trail: [], lead: [60, -190], fist: [60, -190] };
  function sample(keys, t) { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const A = keys[i], B = keys[Math.min(i + 1, keys.length - 1)], k = B === A ? 1 : (t - A[0]) / (B[0] - A[0]); const q = i === 1 ? inn(k) * .5 + k * .5 : ez(k), o = {}; for (const n in ST) { const u = A[1][n] ?? ST[n], w = B[1][n] ?? ST[n]; o[n] = lerp(u, w, q); } return o; }
  const c1 = A => A.contact + .34;
  function heroUpdate(dt) {
    const h = hero; let T = { ...ST }, x = h.home, stiff = 420;
    const breathe = Math.sin(t * 2.1), sway = Math.sin(t * 1.05);
    if (h.mood === 'fight') { T.hy += breathe * 1.8 - Math.max(0, Math.sin(t * 4.2)) * 2; T.hx = sway * 4; T.ly += Math.sin(t * 2.1 + .6) * 2.4; T.ry += Math.sin(t * 2.1 + 1.2) * 2.4; T.lx += sway * 3; T.ln += sway * .018; x += sway * 3; }
    else Object.assign(T, POSE[h.mood] || {}); if (h.mood === 'stand') { T.hy += breathe * .9; T.hd = Math.sin(t * .6) * .1; T.ln += breathe * .008; }
    if (h.act) {
      const A = h.act; A.t += dt;
      if (A.k === 'hit') {
        T = sample(A.keys, A.t); { const q = A.aim * clamp((A.t - .1) / .15, 0, 1) * clamp((c1(A) - A.t) / .2, 0, 1); T.ly += q; T.ry += q; T.hy -= q * .3; } stiff = A.t > .12 && A.t < .5 ? 2600 : 620; const c0 = A.contact;
        const u = A.t < c0 ? lerp(-.05 * ez(A.t / .14), 1, inn((A.t - .07) / (c0 - .07))) : A.t < c0 + .16 ? 1 : 1 - ez((A.t - c0 - .16) / .46); x = h.home + A.reach * u;
        if (A.t >= c0 && !A.done) { A.done = 1; A.on(); } if (A.t > c0 + .72) h.act = null;
      } else if (A.k === 'hurt') {
        if (A.t < .14) { Object.assign(T, POSE.brace); } else { const q = A.t < .24 ? 1 : 1 - ez((A.t - .34) / .5); for (const n in POSE.hurt) T[n] = lerp(T[n], POSE.hurt[n], q); x -= A.push * q; stiff = 900; } if (A.t > .95) h.act = null;
      } else if (A.k === 'run') { const u = ez(A.t / A.dur); x = lerp(A.from, h.home, u); const sp = Math.sin(Math.PI * clamp(A.t / A.dur, 0, 1)); for (const n in POSE.run) T[n] = lerp(T[n], POSE.run[n], clamp(sp * 1.6, 0, 1)); const ph = h.x / 46; T.lx += Math.sin(ph) * 26 * sp; T.rx -= Math.sin(ph) * 30 * sp; T.ly -= Math.cos(ph) * 10 * sp; T.hy += Math.abs(Math.sin(ph)) * 5 * sp; if (A.t >= A.dur) { h.act = null; A.on && A.on(); } }
    }
    const px = h.x; h.x = x; h.v = lerp(h.v, dt > 0 ? (x - px) / dt : 0, Math.min(1, dt * 30));
    const n = Math.ceil(dt / .004); for (let i = 0; i < n; i++) { const d = dt / n; for (const k in ST) { const hand = k === 'lx' || k === 'ly' || k === 'rx' || k === 'ry', st = hand ? stiff * 1.25 : stiff, z = hand ? .74 : .86; h.pv[k] = (h.pv[k] || 0) + ((T[k] - h.p[k]) * st - (h.pv[k] || 0) * 2 * z * Math.sqrt(st)) * d; h.p[k] += h.pv[k] * d; }
      h.antV += ((-h.v * .05 - h.p.ln * 26) - h.ant) * 190 * d - h.antV * 6 * d; h.ant += h.antV * d; }
    h.coat = lerp(h.coat, clamp(h.v * .03, -16, 16), Math.min(1, dt * 9));
    const o = { th: 15, lift: 9, land: X => Math.abs(h.v) > 200 && splash(X, 3) };
    if (h.p.air > 6) { for (const [f, k] of [[h.ff, 'fa'], [h.bf, 'ba']]) { f.t = 1; f.x = lerp(f.x, h.x + h.p[k], Math.min(1, dt * 22)); f.y = h.p.air; f.r = .5; } }
    else { for (const f of [h.ff, h.bf]) if (f.t >= 1 && f.y > 0) { f.y = 0; f.r = 0; } h.ff.step(dt, h.x + h.p.fa, h.v, h.bf, o); h.bf.step(dt, h.x + h.p.ba, h.v, h.ff, o); }
  }
  function heroDraw(g) {
    const h = hero, p = h.p; g.save(); g.translate(h.x, GY); const hx = p.hx, hy = -p.hy - p.air;
    const sn = Math.sin(p.ln), cs = Math.cos(p.ln), sx = hx + sn * 78, sy = hy - cs * 78; // 어깨 중심
    const fs = [sx + 13 - p.tw * 17, sy + 7], ns = [sx - 13 + p.tw * 21, sy + 9]; // 먼 어깨, 가까운 어깨
    const C = { tr: '#2b3437', trF: '#171d1f', jk: '#37474a', jkF: '#1d2729', gl: '#8a5328', glF: '#4b2d17', hi: '#ffffff12' };
    const leg = (f, ox, col, hi) => { const X = f.x - h.x, k = ik(hx + ox, hy, X, -9 - f.y, 60, 61, -1); limb(g, hx + ox, hy, k[0], k[1], 15, 10.5, col, hi); limb(g, k[0], k[1], k[2], k[3], 10.5, 7.5, col, hi);
      if (hi) { g.fillStyle = '#11171a'; g.beginPath(); g.ellipse(k[0] + 4, k[1], 7.5, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#cfd8cf'; g.save(); g.translate(k[2], k[3]); g.rotate(Math.atan2(k[3] - k[1], k[2] - k[0]) - Math.PI / 2); g.fillRect(-9, -26, 18, 5); g.restore(); }
      g.save(); g.translate(k[2], k[3]); g.rotate(f.r); g.fillStyle = hi ? '#1c1815' : '#0e0c0a'; g.beginPath(); g.moveTo(-9, -14); g.lineTo(9, -14); g.lineTo(11, -4); g.quadraticCurveTo(27, -2, 27, 9); g.lineTo(-11, 9); g.closePath(); g.fill(); g.fillStyle = '#060505'; g.fillRect(-11, 7, 38, 3.5); g.restore(); };
    const arm = (s, tx, ty, col, gl, hi, bend) => { const k = ik(s[0], s[1], sx + tx, sy + ty, 45, 45, bend); limb(g, s[0], s[1], k[0], k[1], 12.5, 9.5, col, hi); limb(g, k[0], k[1], k[2], k[3], 9.5, 7.2, col, hi); const A = Math.atan2(k[3] - k[1], k[2] - k[0]);
      g.save(); g.translate(k[2], k[3]); g.rotate(A); g.fillStyle = gl; g.beginPath(); g.roundRect(-20, -9, 20, 18, 4); g.fill(); g.beginPath(); g.roundRect(-5, -10.5, 22, 21, 8); g.fill(); g.fillStyle = '#9da8a2'; g.beginPath(); g.roundRect(11, -9, 6, 18, 2); g.fill(); g.fillStyle = '#0004'; g.fillRect(-20, 2, 20, 6); g.restore(); return [k[2] + Math.cos(A) * 14, k[3] + Math.sin(A) * 14]; };
    const T = (u, v) => [lerp(sx, hx, v) + cs * u, lerp(sy, hy, v) + sn * u]; // 몸통 좌표
    h.lead = arm(fs, p.lx, p.ly, C.jkF, C.glF, 0, 1); leg(h.bf, -5, C.trF, 0);
    // 등짐 무전기와 안테나
    g.save(); g.translate(...T(0, 0)); g.rotate(p.ln); g.fillStyle = '#1a2120'; g.beginPath(); g.roundRect(-45, 0, 30, 58, 4); g.fill(); g.fillStyle = '#2c3633'; g.fillRect(-43, 3, 22, 20); g.fillStyle = '#0b0f0e'; g.fillRect(-41, 27, 18, 14); g.fillStyle = Math.sin(t * 5) > 0 ? '#7fe0a8' : '#2e5a43'; g.beginPath(); g.arc(-38, 48, 2.2, 0, TAU); g.fill(); g.fillStyle = '#8b968f'; for (const y of [9, 17]) { g.beginPath(); g.arc(-27, y, 3, 0, TAU); g.fill(); } g.restore();
    const ab = T(-38, 0); g.strokeStyle = '#141a19'; g.lineWidth = 3; g.beginPath(); g.moveTo(...ab); g.quadraticCurveTo(ab[0] - 4 + h.ant * .25, ab[1] - 60, ab[0] - 8 + h.ant, ab[1] - 112 + Math.abs(h.ant) * .2); g.stroke(); g.fillStyle = '#e8472f'; g.beginPath(); g.arc(ab[0] - 8 + h.ant, ab[1] - 113 + Math.abs(h.ant) * .2, 2.6, 0, TAU); g.fill();
    leg(h.ff, 6, C.tr, C.hi);
    // 작업복 상의
    const co = h.coat; g.fillStyle = grad(g, sx - 24, 0, sx + 26, 0, [[0, '#1c2628'], [.6, '#36474a'], [1, '#54696b']]); g.beginPath(); g.moveTo(...T(-21, .04)); g.quadraticCurveTo(...T(0, -.13), ...T(21, .05)); g.quadraticCurveTo(...T(27, .42), ...T(18, .98)); g.lineTo(hx + 20 - co * .4, hy + 20); g.lineTo(hx - 20 - co, hy + 26 - Math.abs(co) * .3); g.lineTo(...T(-18, .9)); g.quadraticCurveTo(...T(-27, .45), ...T(-21, .04)); g.fill();
    // 반사 조끼
    g.fillStyle = '#b5522a'; g.beginPath(); g.moveTo(...T(-17, .03)); g.lineTo(...T(15, .03)); g.quadraticCurveTo(...T(25, .4), ...T(18, .84)); g.lineTo(...T(-18, .84)); g.quadraticCurveTo(...T(-25, .4), ...T(-17, .03)); g.fill();
    g.fillStyle = '#00000038'; g.beginPath(); g.moveTo(...T(-17, .03)); g.lineTo(...T(-3, .03)); g.lineTo(...T(-4, .84)); g.lineTo(...T(-18, .84)); g.quadraticCurveTo(...T(-25, .4), ...T(-17, .03)); g.fill();
    const band = (A, B, w) => { g.strokeStyle = '#e4ebdf'; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); }; band(T(-22, .58), T(21, .58), 7); band(T(8, .03), T(9, .55), 5.5); band(T(-12, .03), T(-13, .55), 5.5);
    // 공구 벨트
    g.strokeStyle = '#0e1211'; g.lineWidth = 9; g.beginPath(); g.moveTo(...T(-19, .97)); g.lineTo(...T(18, .97)); g.stroke(); g.fillStyle = '#3c2a1c'; g.beginPath(); g.roundRect(hx - 16, hy - 2, 20, 24, 3); g.fill(); g.fillStyle = '#a33b22'; g.fillRect(hx - 12, hy - 12, 4, 14); g.fillStyle = '#c9a23f'; g.fillRect(hx - 5, hy - 10, 4, 12); g.fillStyle = '#aab4ae'; g.fillRect(hx + 9, hy - 2, 5, 9);
    // 머리: 안전모, 보안경, 방진 마스크
    const ha = p.ln * .55 + p.hd, nx = sx + Math.sin(p.ln * .8) * 12 + 3, ny = sy - 9; limb(g, sx, sy + 3, nx, ny - 6, 9, 8, '#1a2224'); g.save(); g.translate(nx + Math.sin(ha) * 20, ny - Math.cos(ha) * 20); g.rotate(ha);
    g.fillStyle = '#232c2d'; g.beginPath(); g.ellipse(0, 0, 15, 18, 0, 0, TAU); g.fill(); g.fillStyle = '#94705a'; g.beginPath(); g.moveTo(5, -9); g.lineTo(14, -7); g.lineTo(16, 0); g.lineTo(5, 4); g.fill();
    g.fillStyle = '#39444a'; g.beginPath(); g.moveTo(3, 2); g.quadraticCurveTo(16, -2, 18, 5); g.quadraticCurveTo(18, 14, 8, 16); g.lineTo(0, 12); g.fill(); g.fillStyle = '#6f7d7c'; g.beginPath(); g.arc(14, 9, 5, 0, TAU); g.fill(); g.fillStyle = '#1c2324'; g.beginPath(); g.arc(14, 9, 2.6, 0, TAU); g.fill();
    g.fillStyle = '#0d1415'; g.beginPath(); g.roundRect(4, -9, 13, 8, 3); g.fill(); g.fillStyle = '#bfe3dd99'; g.fillRect(9, -8, 6, 2);
    g.fillStyle = grad(g, -18, -24, 16, -4, [[0, '#8f6d22'], [.5, '#d6ac47'], [1, '#f2d684']]); g.beginPath(); g.moveTo(-19, -5); g.bezierCurveTo(-21, -30, 14, -32, 16, -9); g.lineTo(26, -6); g.lineTo(25, -3.5); g.lineTo(-19, -4); g.fill(); g.strokeStyle = '#6f5217'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-5, -24); g.quadraticCurveTo(4, -20, 6, -8); g.stroke(); g.fillStyle = '#1b211f'; g.fillRect(12, -18, 8, 8); g.fillStyle = '#fff6d8'; g.fillRect(18, -17, 3, 6); g.strokeStyle = '#1b211f'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -5); g.lineTo(3, 14); g.stroke(); g.restore();
    h.lamp = [h.x + nx + Math.sin(ha) * 20 + Math.cos(ha) * 20 + Math.sin(ha) * 14, GY + ny - Math.cos(ha) * 34 + Math.sin(ha) * 20, ha];
    h.fist = arm(ns, p.rx, p.ry, C.jk, C.gl, C.hi, 1); g.restore();
  }
  // ---------- 설비 기계 ----------
  let foe = null, pieces = [];
  function makeFoe(o) {
    const B = Machines.get(o.kind), boss = !!o.boss, s = o.scale || (o.kind === 'final' ? 1.5 : boss ? 1.42 : .84), by = o.kind === 'final' ? 300 : boss ? 262 : B.spider ? 128 : 142;
    const f = { ...o, B, boss, s, by0: by, x: 0, home: 0, v: 0, off: 0, p: { by, rot: 0, bx: 0, ax: 0, ay: 0, cx: 0, cy: 0 }, pv: {}, act: null, dmg: 0, lost: o.lost || [], feet: [], seed: R() * 9, dead: 0, eye: 1 };
    f.feet = B.hips.map(([x]) => new Foot(x * s * (B.spider ? 1.6 : 1.15))); f.eyeAt = [0, GY - by]; return f;
  }
  function foeUpdate(f, dt) {
    if (f.dead) return foeDie(f, dt);
    const tw = t + f.seed, heavy = f.boss ? .62 : 1, T = { by: f.by0 + Math.sin(tw * 1.9 * heavy) * 3.5 * f.s, rot: Math.sin(tw * 1.3 * heavy) * .022, bx: Math.sin(tw * .8) * 5, ax: -46 + Math.sin(tw * 1.1) * 6, ay: 96 + Math.sin(tw * 1.6) * 6, cx: -20, cy: 104 + Math.sin(tw * 1.5 + 1) * 6 };
    if (f.lost.includes(2)) { T.by = 168; T.rot += .05; } let x = f.home, st = f.boss ? 150 : 210, zt = .55;
    if (f.act) { const A = f.act; A.t += dt;
      if (A.k === 'in') { const u = out(A.t / A.dur); x = f.home + A.from * (1 - u); T.rot -= .05 * (1 - u); T.by += Math.abs(Math.sin(A.t * 9 * heavy)) * 8 * (1 - u); if (A.t >= A.dur) { f.act = null; A.on && A.on(); } }
      else if (A.k === 'atk') { const c0 = A.contact, pre = c0 - .13; let u; if (A.t < pre) { const k = ez(A.t / pre); u = -.12 * k; T.by += (f.boss ? 20 : 14) * k; T.rot += .2 * k; T.ax = lerp(T.ax, 40, k); T.ay = lerp(T.ay, -130, k); T.bx += 18 * k; } else if (A.t < c0 + .14) { const k = inn((A.t - pre) / .13); u = lerp(-.12, 1, k); T.rot = lerp(.2, -.3, k); T.by = f.by0 - 22 * k; T.ax = lerp(40, -150, k); T.ay = lerp(-130, 40, k); st = 1500; zt = .8; } else { const k = ez((A.t - c0 - .14) / .6); u = 1 - k; T.rot = lerp(-.3, T.rot, k); T.ax = lerp(-150, T.ax, k); T.ay = lerp(70, T.ay, k); } x = f.home - A.reach * u; if (A.t >= c0 && !A.done) { A.done = 1; A.on(); } if (A.t > c0 + .78) f.act = null; }
      else if (A.k === 'hurt') { const q = A.t < .07 ? A.t / .07 : 1 - ez((A.t - .12) / .5); x = f.home + A.push * q; if (A.t > .7) f.act = null; } }
    const px = f.x; f.x = x; f.v = lerp(f.v, dt > 0 ? (x - px) / dt : 0, Math.min(1, dt * 26));
    const n = Math.ceil(dt / .005); for (let i = 0; i < n; i++) { const d = dt / n; for (const k in T) { f.pv[k] = (f.pv[k] || 0) + ((T[k] - f.p[k]) * st - (f.pv[k] || 0) * 2 * zt * Math.sqrt(st)) * d; f.p[k] += f.pv[k] * d; } }
    f.feet.forEach((F, i) => F.step(dt, f.x + f.B.hips[i][0] * f.s * (f.B.spider ? 1.6 : 1.2), f.v, f.feet[(i + 1) % f.feet.length], { th: f.boss ? 30 : 20, lift: f.boss ? 20 : 15, dur: f.boss ? .36 : .22, land: X => { if (f.boss && Math.abs(f.v) > 40) { shake(.28); dust(X, 5); Sound.play('step'); } } }));
    if (!RM && f.dmg > .3 && R() < dt * (2 + f.dmg * 9)) smoke(f.x + rr(-40, 40) * f.s, GY - f.p.by - rr(0, 50) * f.s, 1, .7); if (!RM && R() < dt * (1 + f.dmg * 7)) sparks(f.x + rr(-60, 60) * f.s, GY - f.p.by + rr(-40, 40) * f.s, 3, 160, scene.rim);
  }
  function foeDie(f, dt) {
    f.dead += dt; const d = f.dead; f.eye = d < .7 ? (R() > .5 ? 1 : .15) : 0; f.pv.by = (f.pv.by || 0) - 900 * dt * (d > .08 ? 1 : 0); f.p.by = Math.max(f.B.h * f.s * .8, f.p.by + f.pv.by * dt); if (f.p.by === f.B.h * f.s * .8 && !f.fell) { f.fell = 1; shake(f.boss ? .8 : .4); dust(f.x, 14); Sound.play('step'); } f.p.rot = lerp(f.p.rot, .2, Math.min(1, dt * 5));
    if (d < f.fuse && R() < dt * 40) { sparks(f.x + rr(-70, 70) * f.s, GY - f.p.by + rr(-60, 50) * f.s, 5, 340, '#ffd9a0'); smoke(f.x + rr(-50, 50) * f.s, GY - f.p.by, 1, 1); }
    if (d >= f.fuse && !f.blown) { f.blown = 1; explode(f); }
  }
  function piston(g, x1, y1, x2, y2, l1, l2, w, bend, dark) { const k = ik(x1, y1, x2, y2, l1, l2, bend), A = dark ? '#1a201f' : '#39433f', B = dark ? '#3a4340' : '#8d9993'; limb(g, x1, y1, k[0], k[1], w, w * .72, A, dark ? 0 : '#ffffff1c'); limb(g, k[0], k[1], k[2], k[3], w * .42, w * .4, B); limb(g, lerp(k[0], k[2], .0), lerp(k[1], k[3], 0), lerp(k[0], k[2], .45), lerp(k[1], k[3], .45), w * .66, w * .6, A); for (const [X, Y, r] of [[x1, y1, w * .8], [k[0], k[1], w * .78]]) { g.fillStyle = '#0c100f'; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); g.fillStyle = dark ? '#47514d' : '#98a49d'; g.beginPath(); g.arc(X, Y, r * .5, 0, TAU); g.fill(); } return k; }
  function foeDraw(g, f) {
    if (f.blown) return; const s = f.s, p = f.p, B = f.B, bx = f.x + p.bx, by = GY - p.by, cs = Math.cos(p.rot), sn = Math.sin(p.rot), P = (x, y) => [bx + (x * cs - y * sn) * s, by + (x * sn + y * cs) * s], fin = f.kind === 'final';
    const leg = i => { const F = f.feet[i], [hx, hy] = P(...B.hips[i]), dark = B.spider ? i % 2 === 0 : i === 1, L = Math.max(60, (f.by0 - B.hips[i][1] * s) * (B.spider ? .92 : .6)); if (f.lost.includes(2)) return; const k = piston(g, hx, hy, F.x, GY - 7 - F.y, L, L, (B.spider ? 6.5 : 13) * s, i < B.hips.length / 2 ? 1 : -1, dark); g.fillStyle = dark ? '#141918' : '#2c3532'; g.beginPath(); const w = (B.spider ? 9 : 26) * s; g.moveTo(k[2] - w, k[3] + 8); g.lineTo(k[2] - w * .6, k[3] - 8 * s); g.lineTo(k[2] + w * .6, k[3] - 8 * s); g.lineTo(k[2] + w, k[3] + 8); g.fill(); };
    const arm = (sx, sy, tx, ty, dark) => { const A = P(sx, sy), k = piston(g, A[0], A[1], A[0] + tx * s * .9, A[1] + ty * s * .95, 74 * s, 74 * s, 13 * s, 1, dark), an = Math.atan2(k[3] - k[1], k[2] - k[0]); g.save(); g.translate(k[2], k[3]); g.rotate(an); g.scale(s, s); Machines.plate(g, -6, -19, 32, 38, 5, dark ? [[0, '#2b3330'], [1, '#0c100f']] : Machines.STEEL); g.fillStyle = dark ? '#1b211f' : '#59655f'; for (const y of [-17, -4, 9]) { g.beginPath(); g.moveTo(24, y); g.lineTo(50, y + 2); g.lineTo(56, y + 9); g.lineTo(24, y + 10); g.fill(); } g.restore(); if (!dark) f.hand = [k[2] + Math.cos(an) * 46 * s, k[3] + Math.sin(an) * 46 * s]; };
    for (let i = 0; i < B.hips.length; i++) if (B.spider ? i % 2 === 0 : i === 1) leg(i);
    if (f.boss && !f.lost.includes(0)) arm(34, -38, p.cx, p.cy, true);
    if (f.boss) { g.strokeStyle = '#18201e'; for (const [A, l] of [[-.1, 120], [.28, 150], [.62, 128]]) { const o = P(40, -50), e = P(40 + Math.sin(A) * l, -50 - Math.cos(A) * l), u = [e[0] - o[0], e[1] - o[1]], m = Math.hypot(...u); g.lineWidth = 5 * s; g.beginPath(); g.moveTo(...o); g.lineTo(...e); g.stroke(); g.lineWidth = 2.6 * s; for (let i = 3; i < 8; i++) { const q = i / 7.4, z = (30 - i * 3) * s; g.beginPath(); g.moveTo(o[0] + u[0] * q - u[1] / m * z, o[1] + u[1] * q + u[0] / m * z); g.lineTo(o[0] + u[0] * q + u[1] / m * z, o[1] + u[1] * q - u[0] / m * z); g.stroke(); } } }
    g.strokeStyle = '#0d1211'; g.lineCap = 'round'; for (let i = 0; i < (f.boss ? 6 : 3); i++) { const o = P(-50 + i * 28, B.h - 16), L = (34 + i * 13 % 30) * s; g.lineWidth = (3.2 - i % 2) * s; g.beginPath(); g.moveTo(...o); g.quadraticCurveTo(o[0] - clamp(f.v, -400, 400) * .03 + Math.sin(t * 2 + i) * 6, o[1] + L * .7, o[0] - clamp(f.v, -400, 400) * .05 + Math.sin(t * 1.7 + i) * 12, o[1] + L); g.stroke(); }
    g.save(); g.translate(bx, by); g.rotate(p.rot); g.scale(s, s); Machines.blit(g, f.kind);
    if (f.boss && !fin) { const w = B.w; Machines.plate(g, -w - 10, -58, 40, 30, 5); Machines.plate(g, w - 30, -58, 40, 30, 5); Machines.bolt(g, -w + 10, -43, 5); Machines.bolt(g, w - 10, -43, 5); g.fillStyle = '#c9a23f'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-w - 6 + i * 8, -32); g.lineTo(-w - 2 + i * 8, -38); g.lineTo(-w + 2 + i * 8, -38); g.lineTo(-w - 2 + i * 8, -32); g.fill(); } }
    if (f.dmg > .25 || f.lost.includes(3)) { const q = f.lost.includes(3) ? 1 : f.dmg; g.fillStyle = '#050303'; g.beginPath(); [[8, 8], [26, 2], [42, 14], [36, 32], [18, 36], [4, 24]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - 22) * (1 + q) + 22, (y - 20) * (1 + q) + 16)); g.fill(); g.strokeStyle = '#ff8a50'; g.lineWidth = 1.5; for (let i = 0; i < 2 + q * 4; i++) { g.beginPath(); g.moveTo(8 + i * 7, 4); g.lineTo(14 + i * 5 + Math.sin(t * 9 + i) * 2, 16); g.lineTo(10 + i * 6, 32); g.stroke(); } }
    g.restore();
    if (f.gem) { const q = P(0, -B.h * .5); f.gemAt = q; }
    if (fin && !f.lost.includes(4)) { g.save(); g.translate(...P(-10, -128)); g.rotate(p.rot * 1.6 + Math.sin(t) * .03); g.scale(s, s); Machines.blit(g, 'finalHead'); g.restore(); f.eyeAt = P(-34, -131); } else f.eyeAt = P(...(fin ? [0, 4] : B.eye));
    for (let i = 0; i < B.hips.length; i++) if (B.spider ? i % 2 === 1 : i === 0) leg(i);
    if (f.boss && !f.lost.includes(1)) arm(-B.w * .72, -40, p.ax, p.ay, false);
  }
  function foeGlow(g, f) { if (f.blown || !f.eyeAt) return; const [x, y] = f.eyeAt, k = f.eye * (.8 + Math.sin(t * 7 + f.seed) * .12), r = (f.boss ? 30 : 20) * (1 + (f.act && f.act.k === 'atk' ? .8 : 0)); glow(g, x, y, r * 2.2, '#ff3b1e', .55 * k); g.fillStyle = `rgba(255,214,190,${k})`; g.beginPath(); g.ellipse(x, y, r * .3, r * .2, 0, 0, TAU); g.fill(); if (f.dmg > .4) { const w = f.x + f.p.bx + 16 * f.s; glow(g, w, GY - f.p.by + 16 * f.s, 60 * f.s, '#ff7a30', .3 * f.dmg + Math.sin(t * 13) * .05); } if (f.gemAt) { glow(g, f.gemAt[0], f.gemAt[1], 62, '#5fe0cc', .5 + Math.sin(t * 4) * .15); gemShape(g, f.gemAt[0], f.gemAt[1], 15); } if (!RM && f.kind === 'trans' && R() < .1) bolt(f.x - 46 * f.s, GY - f.p.by - 120 * f.s, f.x + 46 * f.s, GY - f.p.by - 120 * f.s, '#bfe6ff', .07); }
  function gemShape(g, x, y, r) { g.fillStyle = '#9be0d3'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .72, y - r * .2); g.lineTo(x, y + r); g.lineTo(x - r * .72, y - r * .2); g.fill(); g.fillStyle = '#4d9c92'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .72, y - r * .2); g.lineTo(x, y + r); g.fill(); }
  // ---------- 효과 ----------
  let glowTex; const gc = {};
  function glow(g, x, y, r, col, al) { if (!gc[col]) { const k = mk(64, 64), q = k.getContext('2d'), G = q.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, col); G.addColorStop(.35, col + '66'); G.addColorStop(1, col + '00'); q.fillStyle = G; q.fillRect(0, 0, 64, 64); gc[col] = k; } g.globalAlpha = clamp(al, 0, 1); g.drawImage(gc[col], x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  const shake = v => { if (!RM) cam.trauma = Math.min(1, cam.trauma + v); };
  function sparks(x, y, n, sp = 480, col = '#ffe2b0') { if (RM) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const A = R() * TAU, v = R() ** .6 * sp; parts.push({ k: 's', x, y, vx: Math.cos(A) * v, vy: Math.sin(A) * v - sp * .3, l: rr(.25, .8), t: 0, col, w: rr(.8, 2.8) }); } }
  function smoke(x, y, n, s = 1) { for (let i = 0; i < n; i++) parts.push({ k: 'm', x: x + rr(-12, 12), y, vx: rr(-24, 24), vy: rr(-70, -26), l: rr(.9, 2), t: 0, r: rr(14, 30) * s }); }
  function dust(x, n) { if (!RM) for (let i = 0; i < n; i++) parts.push({ k: 'm', x: x + rr(-16, 16), y: GY + 2, vx: rr(-120, 120), vy: rr(-46, -8), l: rr(.4, .9), t: 0, r: rr(10, 22), d: 1 }); }
  function splash(x, n) { if (!RM) for (let i = 0; i < n; i++) parts.push({ k: 's', x, y: GY + 4, vx: rr(-90, 90), vy: rr(-170, -50), l: rr(.15, .35), t: 0, col: '#d7e6de', w: 1.1 }); }
  function ring(x, y, r, col = '#fff') { parts.push({ k: 'r', x, y, l: .32, t: 0, r, col }); }
  function bolt(x1, y1, x2, y2, col = '#bfe6ff', l = .16) { parts.push({ k: 'b', x: x1, y: y1, x2, y2, l, t: 0, col, s: R() * 1e4 | 0 }); }
  function text(v, x, y, s, col) { texts.push({ v, x, y, s, col, t: 0 }); }
  function explode(f) {
    const sp = Machines.sprite(f.kind), N = f.boss ? 30 : 16, cx = f.x + f.p.bx, cy = GY - f.p.by, sz = 260 * f.s; const rc = Math.ceil(Math.sqrt(N));
    for (let i = 0; i < rc; i++) for (let j = 0; j < rc; j++) { const u = (i + .5) / rc, v = (j + .5) / rc; if (Math.hypot(u - .5, v - .5) > .48) continue; const poly = []; for (let q = 0; q < 6; q++) { const A = q / 6 * TAU, r = (.55 + R() * .4) / rc; poly.push([Math.cos(A) * r * sz, Math.sin(A) * r * sz]); } pieces.push({ sp, u, v, sz, poly, x: cx + (u - .5) * sz, y: cy + (v - .5) * sz, vx: (u - .5) * 900 + rr(-160, 260), vy: (v - .5) * 500 - rr(200, 620), a: 0, w: rr(-9, 9), t: 0, r: sz / rc * .4 }); }
    sparks(cx, cy, f.boss ? 110 : 60, f.boss ? 900 : 640); sparks(cx, cy, 26, 420, '#ff8a50'); smoke(cx, cy, f.boss ? 18 : 9, f.boss ? 2.4 : 1.5); ring(cx, cy, f.boss ? 420 : 240, '#ffdcae'); light = f.boss ? 1 : .6; shake(f.boss ? 1 : .6); dust(cx, 18); Sound.play(f.boss ? 'boom' : 'break');
    if (f.gem) for (let i = 0; i < 18; i++) parts.push({ k: 's', x: cx, y: cy, vx: rr(-260, 260), vy: rr(-460, -60), l: rr(.6, 1.2), t: 0, col: '#7ff0dc', w: 2.4 });
  }
  function fxUpdate(dt) {
    for (const p of parts) { p.t += dt; if (p.k === 's') { p.vy += 1000 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GY + 12) { p.y = GY + 12; p.vy *= -.36; p.vx *= .6; } } else if (p.k === 'm') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.6; p.r += 26 * dt; } } parts = parts.filter(p => p.t < p.l);
    for (const p of pieces) { p.t += dt; p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; const fl = GY + 22 - p.r * .5; if (p.y > fl) { p.y = fl; if (p.vy > 160) splash(p.x, 2); p.vy *= -.3; p.vx *= .62; p.w *= .5; } } pieces = pieces.filter(p => p.t < 4.5);
    texts = texts.filter(p => (p.t += dt) < 1.15);
  }
  function fxDraw(g) {
    for (const p of pieces) { g.save(); g.globalAlpha = clamp(4.5 - p.t, 0, 1); g.translate(p.x, p.y); g.rotate(p.a); g.beginPath(); p.poly.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); g.clip(); g.drawImage(p.sp, -p.u * p.sz, -p.v * p.sz, p.sz, p.sz); g.restore(); }
    for (const p of parts) if (p.k === 'm') glow(g, p.x, p.y, p.r, p.d ? scene.sky[1] : '#0c100f', (1 - p.t / p.l) * (p.d ? .3 : .6));
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const p of parts) { const k = 1 - p.t / p.l; if (p.k === 's') { g.globalAlpha = k; g.strokeStyle = p.col; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .028, p.y - p.vy * .028); g.stroke(); } else if (p.k === 'r') { const u = out(p.t / p.l); g.globalAlpha = k * .8; g.strokeStyle = p.col; g.lineWidth = 1 + k * 9; g.beginPath(); g.ellipse(p.x, p.y, p.r * u * .8, p.r * u, 0, 0, TAU); g.stroke(); } else if (p.k === 'b') { const rd = rnd(p.s + (p.t * 30 | 0) + 1), n = 9; g.globalAlpha = Math.min(1, k * 2); for (const [w, col] of [[9, p.col + '44'], [2.4, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p.x, p.y); const r2 = rnd(p.s + (p.t * 30 | 0) + 1); for (let i = 1; i < n; i++) { const u = i / n, j = Math.hypot(p.x2 - p.x, p.y2 - p.y) * .09; g.lineTo(lerp(p.x, p.x2, u) + (r2() - .5) * j, lerp(p.y, p.y2, u) + (r2() - .5) * j * 2); } g.lineTo(p.x2, p.y2); g.stroke(); } } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // ---------- 한 프레임 ----------
  const sep = () => clamp(W * .4, 270, 430);
  function camera(dt) { const tx = (hero.home + (foe && !foe.blown ? foe.home : hero.home + sep())) / 2 + cam.off; cam.off = lerp(cam.off, cam.offT, Math.min(1, dt * 4)); cam.x = lerp(cam.x, tx, 1 - Math.pow(.02, dt)); cam.z = lerp(cam.z, cam.zt * (foe && foe.boss ? foe.kind === 'final' ? .84 : .93 : 1.08) * Math.min(1, W / (foe && foe.boss ? 760 : 600)), 1 - Math.pow(.004, dt)); cam.trauma = Math.max(0, cam.trauma - dt * 1.9); cam.zt = lerp(cam.zt, 1, Math.min(1, dt * 3)); }
  function apply(g, par = 1, y = 0) { const q = cam.trauma ** 2 * 26, z = cam.z, sx = (noise(t * 31) - .5) * q * 2, sy = (noise(t * 37 + 50) - .5) * q * 2, rot = (noise(t * 29 + 90) - .5) * cam.trauma ** 2 * .03; g.setTransform(K, 0, 0, K, 0, 0); g.translate(W / 2 + sx, 430 + sy); g.rotate(rot); g.scale(1 + (z - 1) * par, 1 + (z - 1) * par); g.translate(-cam.x * par, -430); }
  const noise = x => { const i = Math.floor(x), f = x - i, h = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); }; return lerp(h(i), h(i + 1), f * f * (3 - 2 * f)); };
  function layer(img, par) { apply(c, par); const L = cam.x * par - W, i0 = Math.floor(L / TW), i1 = Math.floor((cam.x * par + W) / TW); for (let i = i0; i <= i1; i++) c.drawImage(img, i * TW, 0, TW + 1, H); }
  function actor(draw, dir) { // 역광 테두리까지 입혀 본 화면과 바닥 반사에 그립니다.
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, LA.width, LA.height); apply(a); draw(a); a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-atop'; a.fillStyle = grad(a, 0, 120 * K, 0, GY * K, [[0, scene.sky[0] + '18'], [1, scene.gr[1] + '88']]); a.fillRect(0, 0, LA.width, LA.height); if (light > .02) { a.fillStyle = `rgba(255,236,210,${light * .3})`; a.fillRect(0, 0, LA.width, LA.height); }
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'copy'; b.drawImage(LA, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = scene.rim; b.fillRect(0, 0, LB.width, LB.height); b.globalCompositeOperation = 'destination-out'; b.drawImage(LA, -dir * 2.1 * K, 2 * K); a.globalCompositeOperation = 'source-over'; a.globalAlpha = .9; a.drawImage(LB, 0, 0); a.globalAlpha = 1;
    const gy = (430 + (GY + 6 - 430) * cam.z) * K, r = K / K; c.setTransform(1, 0, 0, -.42, 0, gy * 1.42); c.globalAlpha = .2; c.drawImage(LA, 0, 0, cv.width, cv.height); c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(LA, 0, 0, cv.width, cv.height);
  }
  function shadow(x, r) { glow(c, x, GY + 6, r, '#000000', 0); c.fillStyle = '#00000055'; for (const k of [1, .8, .6]) { c.beginPath(); c.ellipse(x, GY + 6, r * k, 10 * k, 0, 0, TAU); c.fill(); } }
  function frame(dt0, skip) {
    dtReal = dt0; if (slowT > 0) { slowT -= dt0; if (slowT <= 0) slow = 1; } let dt = dt0 * slow; if (stop > 0) { stop -= dt0; dt = dt0 * .04; } t += dt;
    for (const q of queue) q.t -= dt; const due = queue.filter(q => q.t <= 0); queue = queue.filter(q => q.t > 0); due.forEach(q => q.f());
    heroUpdate(dt); if (foe) foeUpdate(foe, dt); fxUpdate(dt); camera(dt0); flash = Math.max(0, flash - dt0 * 2.4); light = Math.max(0, light - dt0 * 2.2); letter = lerp(letter, letterT, Math.min(1, dt0 * 5)); if (skip) return;
    c.setTransform(K, 0, 0, K, 0, 0); c.drawImage(sky, 0, 0, W, H); const gx = W * .55; c.globalCompositeOperation = 'lighter'; glow(c, gx, 400, 420, scene.rim, .34 + light * .4); c.globalCompositeOperation = 'source-over';
    if (!RM && !scene.ember && R() < dt0 * .05) light = .55;
    c.fillStyle = scene.gr[1]; c.fillRect(0, 500, W, 60); layer(far, .16); layer(mid, .42); layer(near, 1);
    c.setTransform(K, 0, 0, K, 0, 0); for (let i = 0; i < 3; i++) { const x = ((t * (9 + i * 5) + i * 700 - cam.x * .5) % (W + 900) + W + 900) % (W + 900) - 450; c.save(); c.scale(1, .2); glow(c, x, (430 - i * 16) * 5, 430, scene.sky[1], .2); c.restore(); }
    apply(c); if (hero.on) shadow(hero.x + hero.p.hx, 60); if (foe && !foe.blown) shadow(foe.x, foe.B.w * foe.s * 1.05);
    if (foe && !foe.blown) actor(g => foeDraw(g, foe), -1); if (hero.on) actor(heroDraw, 1);
    apply(c); c.globalCompositeOperation = 'lighter'; if (foe) foeGlow(c, foe);
    if (hero.on && hero.lamp) { const [x, y, A] = hero.lamp; c.save(); c.translate(x, y); c.rotate(A * .6 + .06); c.fillStyle = grad(c, 0, 0, 330, 0, [[0, '#fff2cc50'], [.3, '#fff2cc20'], [1, '#fff2cc00']]); c.beginPath(); c.moveTo(0, -2); c.lineTo(330, -52); c.lineTo(330, 64); c.lineTo(0, 3); c.fill(); c.restore(); glow(c, x, y, 20, '#fff2cc', .9);
      if (hero.act && hero.act.k === 'hit' && !RM) { const hd = hero.act.lead ? hero.lead : hero.fist; hero.trail.push([hero.x + hd[0], GY + hd[1]]); if (hero.trail.length > 9) hero.trail.shift(); if (hero.act.t > .12 && hero.act.t < hero.act.contact + .1) { for (let i = 1; i < hero.trail.length; i++) { const k = i / hero.trail.length; c.strokeStyle = hero.act.big ? `rgba(255,190,110,${k * .6})` : `rgba(225,240,232,${k * .38})`; c.lineWidth = k * (hero.act.big ? 30 : 18); c.lineCap = 'round'; c.beginPath(); c.moveTo(...hero.trail[i - 1]); c.lineTo(...hero.trail[i]); c.stroke(); } if (hero.act.big) glow(c, hero.x + hd[0], GY + hd[1], 46, '#ffb45c', .9); } } else hero.trail.length = 0; }
    c.globalCompositeOperation = 'source-over'; fxDraw(c);
    c.setTransform(K, 0, 0, K, 0, 0); c.strokeStyle = '#dbe8e14d'; c.fillStyle = '#ff8a55cc'; c.lineWidth = 1.2; c.beginPath(); for (const p of rain) { if (scene.ember) { p.y -= 46 * p.z * dt; p.x = (p.x + .01 * p.z * dt + 1) % 1; if (p.y < 0) p.y = H; c.moveTo(p.x * W + 2, p.y); c.arc(p.x * W, p.y, 1 + p.z, 0, TAU); } else { p.y += 980 * p.z * dt; p.x -= 150 * p.z * dt / W; if (p.y > 470 + p.z * 70) { if (R() < .3) { c.moveTo(p.x * W - 4, p.y); c.lineTo(p.x * W - 7, p.y - 5); c.moveTo(p.x * W + 1, p.y); c.lineTo(p.x * W + 4, p.y - 5); } p.y = -20; p.x = R() * 1.15; } c.moveTo(p.x * W, p.y); c.lineTo(p.x * W + 4, p.y - 26 * p.z); } } scene.ember ? c.fill() : c.stroke();
    apply(c); c.textAlign = 'center'; c.lineJoin = 'round'; for (const p of texts) { const u = p.t, sc = u < .1 ? lerp(1.7, 1, u / .1) : 1; c.save(); c.globalAlpha = clamp((1.15 - u) / .4, 0, 1); c.translate(p.x, p.y - out(u) * 46); c.scale(sc, sc); c.font = `800 ${p.s}px Hahmlet,"Nanum Myeongjo",serif`; c.lineWidth = 7; c.strokeStyle = '#0d100f'; c.strokeText(p.v, 0, 0); c.fillStyle = p.col; c.fillText(p.v, 0, 0); c.restore(); }
    c.setTransform(K, 0, 0, K, 0, 0); const v = c.createRadialGradient(W / 2, H * .55, H * .42, W / 2, H * .55, Math.max(W, H) * .72); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000c'); c.fillStyle = v; c.fillRect(0, 0, W, H); if (flash > 0) { c.fillStyle = `rgba(${flashC},${flash * .24})`; c.fillRect(0, 0, W, H); } if (light > .3) { c.fillStyle = `rgba(255,244,226,${(light - .3) * .35})`; c.fillRect(0, 0, W, H); }
    if (letter > .01) { c.fillStyle = '#000'; c.fillRect(0, 0, W, 50 * letter); c.fillRect(0, H - 50 * letter, W, 50 * letter); }
  }
  const at = (s, f) => queue.push({ t: s, f });
  function resize() { const r = cv.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; const d = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(r.width * d), h = Math.round(r.height * d); if (cv.width !== w || cv.height !== h) { cv.width = LA.width = LB.width = w; cv.height = LA.height = LB.height = h; } K = h / H; W = w / K; if (foe && !foe.act) foe.home = hero.home + sep() + (foe.boss ? 20 : 0); if (!running) frame(0); }
  const loop = n => { if (!running) return; const dt = Math.min(.034, (n - last) / 1000); last = n; frame(dt); raf = requestAnimationFrame(loop); };
  function reachTo(f) { return f.home - f.B.w * f.s * .8 - 138 - hero.home; }
  return {
    init(canvas) { cv = canvas; c = cv.getContext('2d'); LA = mk(4, 4); a = LA.getContext('2d'); LB = mk(4, 4); b = LB.getContext('2d'); setScene('yard'); new ResizeObserver(resize).observe(cv); resize(); },
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { running = false; cancelAnimationFrame(raf); },
    scene(id) { queue = []; parts = []; pieces = []; texts = []; foe = null; hero.act = null; hero.home = hero.x = 0; hero.ff.x = 42; hero.bf.x = -40; hero.ff.t = hero.bf.t = 1; cam.x = sep() / 2; cam.off = cam.offT = 0; cam.z = 1; letterT = letter = 0; slow = 1; slowT = stop = 0; setScene(id); },
    mood(m) { hero.mood = m; }, letterbox(v) { letterT = v ? 1 : 0; }, cam(off, z) { cam.offT = off; if (z) cam.zt = z; }, at,
    silhouette(o) { foe = makeFoe(o); foe.home = foe.x = hero.home + sep() + 40; foe.feet.forEach((F, i) => F.x = foe.x + foe.B.hips[i][0] * foe.s); },
    spawn(o, on) { foe = makeFoe(o); foe.home = hero.home + sep() + (o.boss ? 20 : 0); foe.x = foe.home + 460; foe.feet.forEach((F, i) => F.x = foe.x + foe.B.hips[i][0] * foe.s); foe.dmg = o.dmg || 0; foe.act = { k: 'in', t: 0, dur: o.boss ? 1.9 : .85, from: o.boss ? 560 : 460, on }; if (o.boss) { at(.5, () => Sound.play('roar')); } },
    advance(on) { const from = hero.x; hero.home += 620; hero.mood = 'fight'; hero.act = { k: 'run', t: 0, dur: 1.05, from, on }; },
    hit(move, { big = false, kill = false, label = '', on }) {
      if (!foe) return; const mv = big ? SMASH : MOVES[move % 4], contact = big ? .44 : .31, r = reachTo(foe) + (big ? -6 : [0, 0, 14, 22][move % 4]); hero.mood = 'fight';
      if (kill && foe.boss && !RM) at(contact - .1, () => { slow = .3; slowT = .55; });
      Sound.play('whoosh'); hero.act = { k: 'hit', t: 0, keys: mv, aim: foe.B.spider && !foe.boss ? 52 : 0, reach: r, contact, big, lead: !big && move % 4 === 0, on: () => {
        const X = foe.x + foe.p.bx - foe.B.w * foe.s * .8, Y = GY + (hero.act.lead ? hero.lead[1] : hero.fist[1]) - 2; foe.act = { k: 'hurt', t: 0, push: foe.boss ? (big ? 34 : 18) : big ? 66 : 40 }; foe.pv.rot = (foe.pv.rot || 0) + (move === 3 ? 3.4 : 2.2) * (big ? 1.5 : 1) * (foe.boss ? .6 : 1); foe.pv.by = (foe.pv.by || 0) + (move === 3 || big ? 190 : -90) * (foe.boss ? .5 : 1);
        stop = RM ? 0 : big ? .13 : .075; shake(big ? .75 : .45); cam.zt = big ? 1.16 : 1.07; light = big ? .55 : .3; sparks(X, Y, big ? 60 : 30, big ? 760 : 520); sparks(X, Y, 8, 260, scene.rim); ring(X, Y, big ? 170 : 92, '#fff3dc'); if (big) { bolt(X, Y, X + rr(40, 120), Y - rr(60, 130)); bolt(X, Y, X + rr(50, 130), Y + rr(20, 90)); } smoke(X, Y, 2, .8); text(label, foe.x, GY - foe.p.by - foe.B.h * foe.s * .9 - 16, big ? 44 : 31, big ? '#ffd9a0' : '#ece6d8'); Sound.play(big ? 'smash' : 'hit'); on && on(); if (kill) { foe.dead = .001; foe.fuse = foe.boss ? 1.25 : .42; foe.act = null; } } };
    },
    dmg(v, lost) { if (foe) { foe.dmg = v; if (lost) { foe.lost = lost; } } },
    limb(label) { if (!foe) return; explodeBit(); text(label, foe.x, 190, 42, '#ffd9c9'); },
    hurt({ label = '', on } = {}) {
      if (!foe) return; const boss = foe.boss, contact = boss ? .62 : .46; Sound.play('charge'); foe.act = { k: 'atk', t: 0, contact, reach: Math.max(20, foe.home - hero.home - foe.B.w * foe.s - (boss ? 130 : 40)), on: () => { const X = hero.x + 18, Y = GY - 150; for (let i = 0; i < (boss ? 4 : 2); i++) bolt(foe.eyeAt[0], foe.eyeAt[1], X + rr(-20, 20), Y + rr(-30, 60), '#ffb08a', .22); stop = RM ? 0 : .08; shake(boss ? .9 : .6); flash = 1; sparks(X, Y, 26, 420, '#ff9a70'); ring(X, Y, 120, '#ffb08a'); text(label, hero.x, 200, 38, '#ff8b70'); Sound.play('hurt'); on && on(); } }; at(contact - .14, () => { hero.act = { k: 'hurt', t: 0, push: boss ? 84 : 56 }; });
    },
    finish(on) { this.hit(1, { big: true, kill: true, label: '격파', on }); }, down() { hero.mood = 'down'; hero.act = null; }, foe: () => foe, clearFoe() { foe = null; },
    portrait(canvas, kind, boss) { const k = canvas, d = Math.min(devicePixelRatio || 1, 2), r = k.getBoundingClientRect(); k.width = (r.width || 150) * d; k.height = (r.height || 110) * d; const g = k.getContext('2d'), s = Math.min(k.width / 250, k.height / 230); g.translate(k.width / 2, k.height / 2 + 12 * s); g.scale(s, s); Machines.blit(g, kind); const e = Machines.get(kind).eye; g.globalCompositeOperation = 'lighter'; glow(g, e[0], e[1], 44, '#ff3b1e', .7); glow(g, e[0], e[1], 12, '#ffd6be', 1); },
    lattice, rnd, _frame: frame, _state: () => ({ hero, foe, cam, W }),
  };
  function explodeBit() { const X = foe.x - 60, Y = GY - foe.p.by; sparks(X, Y, 90, 800); smoke(X, Y, 10, 1.8); ring(X, Y, 300, '#ffdcae'); shake(1); light = .8; Sound.play('break'); }
})();
