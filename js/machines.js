// 설비 기계 몬스터의 몸체 그림. 한 번만 그려 두고 전투에서는 이미지로 씁니다.
// 몸체 좌표: 가운데가 (0,0), 크기 약 200×180, 왼쪽(주인공 쪽)을 봅니다.
const Machines = (() => {
  const TAU = Math.PI * 2;
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
  const STEEL = [[0, '#3f4a48'], [.18, '#8b9893'], [.4, '#59655f'], [.75, '#2c3532'], [1, '#181e1c']];
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  function plate(c, x, y, w, h, r = 4, stops = STEEL) {
    c.fillStyle = grad(c, x, y, x, y + h, stops); rr(c, x, y, w, h, r); c.fill();
    c.strokeStyle = '#0a0e0d'; c.lineWidth = 1.6; c.stroke();
    c.strokeStyle = '#ffffff26'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + r, y + 1.5); c.lineTo(x + w - r, y + 1.5); c.stroke();
  }
  function bolt(c, x, y, r = 3) {
    c.fillStyle = '#0c100f'; c.beginPath(); c.arc(x, y + 1, r + 1, 0, TAU); c.fill();
    c.fillStyle = grad(c, x, y - r, x, y + r, [[0, '#a7b2ac'], [1, '#3d4643']]); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = '#1b211f'; c.lineWidth = .9; c.beginPath(); c.moveTo(x - r * .6, y - r * .4); c.lineTo(x + r * .6, y + r * .4); c.stroke();
  }
  function cyl(c, x, y, w, h, col) { // 세로 원통
    const e = w * .16;
    c.fillStyle = grad(c, x, 0, x + w, 0, col); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.ellipse(x + w / 2, y + h, w / 2, e, 0, Math.PI, 0, true); c.lineTo(x + w, y); c.fill();
    c.strokeStyle = '#0008'; c.lineWidth = 1; c.stroke();
  }
  function bushing(c, x, y, h, s = 1) { // 애자
    for (let i = 0; i < 5; i++) { const yy = y - i * h / 5, w = (15 - i * 1.5) * s; c.fillStyle = grad(c, x - w, 0, x + w, 0, [[0, '#57382b'], [.3, '#b98468'], [.6, '#6e4433'], [1, '#2c1a13']]); c.beginPath(); c.ellipse(x, yy, w, h / 8, 0, 0, TAU); c.fill(); c.fillRect(x - w * .5, yy - h / 5, w, h / 5); }
    c.fillStyle = '#9aa59f'; c.fillRect(x - 3 * s, y - h - 8, 6 * s, 12); c.beginPath(); c.arc(x, y - h - 9, 5 * s, 0, TAU); c.fill();
  }
  function gauge(c, x, y, r, a) {
    c.fillStyle = '#101514'; c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.fill(); c.strokeStyle = '#87938d'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#d8d3bf'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#23292a'; c.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { const k = -2.4 + i * .6 - Math.PI / 2 + .0; c.beginPath(); c.moveTo(x + Math.cos(k) * r * .75, y + Math.sin(k) * r * .75); c.lineTo(x + Math.cos(k) * r * .92, y + Math.sin(k) * r * .92); c.stroke(); }
    c.strokeStyle = '#b3301c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); c.stroke(); c.fillStyle = '#23292a'; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill();
  }
  function wear(c, seed, n = 260) { // 녹, 긁힘, 빗물 자국
    const r = rnd(seed); c.save(); c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < n; i++) { const x = r() * 240 - 120, y = r() * 240 - 120; c.fillStyle = ['#7a432433', '#0000002e', '#ffffff10', '#8c512a26'][i % 4]; c.beginPath(); c.ellipse(x, y, 1 + r() * 6, 1 + r() * 3, r() * 3, 0, TAU); c.fill(); }
    for (let i = 0; i < 34; i++) { const x = r() * 220 - 110, y = r() * 130 - 90, h = 10 + r() * 50; c.fillStyle = grad(c, 0, y, 0, y + h, [[0, '#6d3a1d55'], [1, '#6d3a1d00']]); c.fillRect(x, y, 1 + r() * 2.4, h); }
    c.fillStyle = grad(c, 0, -110, 0, 110, [[0, '#0000'], [.55, '#0002'], [1, '#000a']]); c.fillRect(-130, -130, 260, 260); c.restore();
  }
  const B = {};
  // 1. 다이오드: 검은 몰드 몸체, 은색 캐소드 띠, 굵은 리드
  B.diode = { eye: [-84, -6], w: 104, h: 52, hips: [[-62, 34], [-22, 40], [26, 40], [64, 34]], spider: 1, draw(c) {
    plate(c, -116, -11, 34, 22, 3); plate(c, 82, -11, 34, 22, 3);
    c.fillStyle = grad(c, 0, -52, 0, 52, [[0, '#2b302f'], [.16, '#737d79'], [.3, '#2e3433'], [.7, '#141817'], [1, '#070908']]); rr(c, -94, -50, 188, 100, 20); c.fill(); c.strokeStyle = '#050706'; c.lineWidth = 2; c.stroke();
    c.fillStyle = grad(c, 0, -52, 0, 52, [[0, '#77827d'], [.16, '#f0f2ea'], [.36, '#96a19b'], [.75, '#48524e'], [1, '#1b211f']]); c.fillRect(-56, -50, 24, 100);
    for (const x of [-26, 74]) { c.fillStyle = grad(c, 0, -56, 0, 56, STEEL); c.fillRect(x, -54, 10, 108); bolt(c, x + 5, -44); bolt(c, x + 5, 42); }
    c.strokeStyle = '#d5d8cc'; c.fillStyle = '#d5d8cc'; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, 0); c.lineTo(66, 0); c.moveTo(18, -17); c.lineTo(18, 17); c.stroke(); c.beginPath(); c.moveTo(44, -16); c.lineTo(44, 16); c.lineTo(19, 0); c.fill();
    c.font = '600 11px "IBM Plex Sans KR",sans-serif'; c.fillText('1N 4740 · 10V', -8, 36);
    c.fillStyle = '#0c0f0e'; c.beginPath(); c.arc(-84, -6, 19, 0, TAU); c.fill(); c.strokeStyle = '#8f9a94'; c.lineWidth = 3; c.stroke(); for (let i = 0; i < 6; i++) bolt(c, -84 + Math.cos(i) * 0 + Math.cos(i * TAU / 6) * 19, -6 + Math.sin(i * TAU / 6) * 19, 2);
  } };
  // 2. 변압기: 적층 철심, 구리 권선, 애자
  B.trans = { eye: [-62, -46], w: 88, h: 82, hips: [[-42, 76], [42, 76]], draw(c) {
    bushing(c, -46, -78, 34); bushing(c, 0, -78, 42, 1.1); bushing(c, 48, -78, 34);
    plate(c, -86, -80, 172, 164, 4, [[0, '#58625e'], [.5, '#39423f'], [1, '#151a19']]);
    c.strokeStyle = '#0e1211aa'; c.lineWidth = 1; for (let y = -76; y < 82; y += 4) { c.beginPath(); c.moveTo(-84, y); c.lineTo(84, y); c.stroke(); }
    c.fillStyle = '#070a09'; c.fillRect(-68, -28, 136, 80);
    for (const x of [-64, 4]) { for (let i = 0; i < 12; i++) { const y = -26 + i * 6.4; c.fillStyle = grad(c, x, 0, x + 60, 0, [[0, '#3c1c0d'], [.22, '#d98b53'], [.42, '#a85a2c'], [.8, '#5a2b13'], [1, '#221008']]); rr(c, x, y, 60, 6, 3); c.fill(); } c.fillStyle = '#c9bd9a'; c.fillRect(x + 24, -28, 9, 80); c.fillStyle = '#00000030'; c.fillRect(x + 31, -28, 3, 80); }
    plate(c, -96, -66, 192, 26, 3); plate(c, -96, 56, 192, 24, 3);
    for (const x of [-86, -30, 30, 86]) { bolt(c, x, -53, 4.5); bolt(c, x, 68, 4.5); }
    c.fillStyle = '#b9ab7d'; c.fillRect(6, -62, 52, 18); c.fillStyle = '#26231a'; c.font = '700 10px "IBM Plex Sans KR",sans-serif'; c.fillText('6600 / 220V', 9, -49);
    c.fillStyle = '#0c0f0e'; rr(c, -82, -58, 42, 22, 5); c.fill(); c.strokeStyle = '#98a39d'; c.lineWidth = 2; c.stroke();
  } };
  // 3. 콘덴서: 전해 콘덴서 묶음
  B.cap = { eye: [-54, 10], w: 92, h: 78, hips: [[-50, 74], [50, 74]], draw(c) {
    const can = (x, y, w, h, t) => {
      cyl(c, x, y, w, h, t ? [[0, '#101a22'], [.24, '#5c7789'], [.42, '#24343f'], [1, '#070c10']] : [[0, '#171512'], [.24, '#7a7264'], [.42, '#332f28'], [1, '#0a0908']]);
      c.fillStyle = '#c9cbbfcc'; c.fillRect(x + w * .66, y + 4, w * .2, h - 2); c.fillStyle = '#20282c'; for (let i = 0; i < h / 22 - 1; i++) c.fillRect(x + w * .7, y + 14 + i * 22, w * .12, 4);
      c.fillStyle = grad(c, x, y - 8, x + w, y + 8, [[0, '#dde3dd'], [.5, '#8d9993'], [1, '#414b47']]); c.beginPath(); c.ellipse(x + w / 2, y, w / 2, w * .16, 0, 0, TAU); c.fill(); c.strokeStyle = '#30393699'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; c.moveTo(x + w / 2, y); c.lineTo(x + w / 2 + Math.cos(a) * w * .38, y + Math.sin(a) * w * .11); } c.stroke();
    };
    can(18, -84, 52, 130, 0); can(-34, -98, 54, 140, 1); can(52, -44, 40, 96, 1); can(-88, -52, 62, 110, 0);
    plate(c, -100, 52, 200, 30, 4, [[0, '#3c5546'], [.3, '#25392e'], [1, '#0c1410']]);
    c.strokeStyle = '#b6813f'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const x = -90 + i * 21; c.beginPath(); c.moveTo(x, 78); c.lineTo(x, 68 - i % 3 * 3); c.lineTo(x + 14, 62); c.stroke(); c.fillStyle = '#d3d6ca'; c.beginPath(); c.arc(x + 14, 61, 2.4, 0, TAU); c.fill(); }
    c.strokeStyle = '#8d9892'; c.lineWidth = 5; c.beginPath(); c.moveTo(-90, 24); c.lineTo(92, 24); c.stroke(); c.strokeStyle = '#262e2b'; c.lineWidth = 1; c.stroke(); bolt(c, -26, 24, 4); bolt(c, 22, 24, 4); bolt(c, 74, 24, 4);
    c.fillStyle = '#0c0f0e'; c.beginPath(); c.arc(-54, 10, 17, 0, TAU); c.fill(); c.strokeStyle = '#98a39d'; c.lineWidth = 3; c.stroke();
  } };
  // 4. 레귤레이터: 방열판 핀, 금속 캔 소자, 전압계
  B.reg = { eye: [-50, -34], w: 88, h: 80, hips: [[-40, 74], [44, 74]], draw(c) {
    for (let i = 0; i < 15; i++) { const x = -94 + i * 13, h = 74 + Math.sin(i / 14 * Math.PI) * 36; c.fillStyle = grad(c, x, 0, x + 9, 0, [[0, '#a9b5af'], [.3, '#5b6762'], [1, '#121716']]); c.beginPath(); c.moveTo(x, 66); c.lineTo(x, -h + 8); c.lineTo(x + 4, -h); c.lineTo(x + 9, -h + 8); c.lineTo(x + 9, 66); c.fill(); c.strokeStyle = '#060908'; c.lineWidth = 1; c.stroke(); }
    plate(c, -98, 48, 200, 34, 4); plate(c, -78, -62, 120, 104, 6, [[0, '#4d5854'], [.5, '#2b3431'], [1, '#141918']]);
    for (const [x, y] of [[-70, -54], [34, -54], [-70, 34], [34, 34]]) bolt(c, x, y, 4);
    gauge(c, 6, -24, 24, -2.1);
    c.fillStyle = '#0a0d0c'; c.fillRect(-66, 10, 96, 18); c.fillStyle = '#e06a3c'; c.font = '700 14px "IBM Plex Sans KR",sans-serif'; c.fillText('ERR 00.0 V', -58, 24);
    for (let i = 0; i < 7; i++) { plate(c, -88 + i * 27, 56, 18, 18, 2, [[0, '#b58a4a'], [1, '#4a3314']]); bolt(c, -79 + i * 27, 65, 4); }
    plate(c, 52, -40, 42, 62, 4, [[0, '#2a302e'], [1, '#090c0b']]); c.fillStyle = '#c9cdc0'; c.font = '700 10px "IBM Plex Sans KR",sans-serif'; c.fillText('LM78', 59, -8); c.fillText('05', 66, 6);
    c.fillStyle = '#0c0f0e'; c.beginPath(); c.arc(-50, -34, 16, 0, TAU); c.fill(); c.strokeStyle = '#98a39d'; c.lineWidth = 3; c.stroke();
  } };
  // 최종 보스: 송신기 랙. 머리는 따로 그립니다.
  B.final = { eye: [0, 400], w: 84, h: 100, hips: [[-40, 92], [44, 92]], draw(c) {
    plate(c, -84, -100, 168, 196, 6, [[0, '#4a4340'], [.5, '#2c2523'], [1, '#120e0d']]);
    for (let r = 0; r < 6; r++) { const y = -92 + r * 31; plate(c, -74, y, 148, 27, 2, [[0, '#3b3634'], [1, '#171312']]); bolt(c, -67, y + 13, 2.5); bolt(c, 67, y + 13, 2.5); }
    gauge(c, -40, -80 + 4, 9, -2); gauge(c, -12, -76, 9, -1); c.fillStyle = '#080706'; for (let i = 0; i < 12; i++) c.fillRect(12 + i * 4, -86, 2, 16);
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 3 ? '#3a1a12' : '#ff6a3c'; c.fillRect(-56 + i % 10 * 11, -54 + (i / 10 | 0) * 9, 5, 4); }
    c.fillStyle = '#070605'; for (let i = 0; i < 9; i++) c.fillRect(-56 + i * 13, 38, 8, 14); for (let i = 0; i < 4; i++) { c.fillStyle = grad(c, 0, 66, 0, 86, STEEL); c.beginPath(); c.arc(-45 + i * 30, 76, 9, 0, TAU); c.fill(); }
    c.fillStyle = '#0a0706'; c.beginPath(); c.arc(0, 4, 26, 0, TAU); c.fill(); c.strokeStyle = '#8b817c'; c.lineWidth = 5; c.stroke(); for (let i = 0; i < 8; i++) bolt(c, Math.cos(i * TAU / 8) * 26, 4 + Math.sin(i * TAU / 8) * 26, 3);
  } };
  const head = c => { // 최종 보스의 머리: 혼 안테나와 스피커
    plate(c, -34, -26, 62, 52, 8, [[0, '#59504c'], [1, '#1b1514']]);
    c.fillStyle = grad(c, 0, -30, 0, 30, STEEL); c.beginPath(); c.moveTo(20, -14); c.lineTo(64, -44); c.lineTo(64, 20); c.lineTo(20, 12); c.fill(); c.strokeStyle = '#0a0706'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#0a0706'; rr(c, -34, -12, 46, 18, 6); c.fill(); c.strokeStyle = '#9c928c'; c.stroke(); for (let i = 0; i < 6; i++) { c.fillStyle = '#0a0706'; c.fillRect(-26 + i * 8, 12, 4, 10); }
    c.strokeStyle = '#6a605b'; c.lineWidth = 3; for (const [x, h] of [[-16, 34], [0, 50], [12, 28]]) { c.beginPath(); c.moveTo(x, -24); c.lineTo(x + 6, -24 - h); c.stroke(); }
  };
  const cache = {}, RES = 3;
  function sprite(kind) {
    if (cache[kind]) return cache[kind];
    const k = document.createElement('canvas'); k.width = k.height = 260 * RES; const c = k.getContext('2d'); c.scale(RES, RES); c.translate(130, 130);
    if (kind === 'finalHead') head(c); else (B[kind] || B.diode).draw(c);
    wear(c, 91 + kind.length * 977); return cache[kind] = k;
  }
  const blit = (c, kind) => c.drawImage(sprite(kind), -130, -130, 260, 260);
  return { B, sprite, blit, plate, bolt, grad, STEEL, rnd, get: k => B[k] || B.diode };
})();
