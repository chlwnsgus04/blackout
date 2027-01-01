// 효과음: 파일 없이 그때그때 합성합니다.
const Sound = (() => {
  let ac, master, noiseBuf, rainGain, beat = 0, beatOn = false, on = true;
  function init() {
    if (ac) { ac.resume && ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ac.createGain(); master.gain.value = on ? .5 : 0; const cp = ac.createDynamicsCompressor(); master.connect(cp); cp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .4; rainGain = ac.createGain(); rainGain.gain.value = .05; n.connect(f); f.connect(rainGain); rainGain.connect(master); n.start();
  }
  function noise(dur, freq, vol, type = 'lowpass', end) { const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (end) f.frequency.exponentialRampToValueAtTime(end, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f); f.connect(g); g.connect(master); n.start(t, Math.random()); n.stop(t + dur); }
  function tone(f0, f1, dur, vol, type = 'sine', delay = 0) { const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02); }
  const FX = {
    whoosh: () => noise(.22, 500, .22, 'bandpass', 2400), hit: () => { tone(170, 46, .22, .9); noise(.09, 3600, .5); tone(620, 240, .12, .12, 'square'); }, smash: () => { tone(130, 30, .5, 1); noise(.28, 2600, .8, 'lowpass', 200); tone(900, 180, .2, .16, 'sawtooth'); },
    break: () => { noise(.6, 3000, .8, 'lowpass', 160); tone(90, 28, .5, .9); for (let i = 0; i < 4; i++) tone(700 + Math.random() * 1400, 300, .14, .08, 'triangle', .05 + i * .07); }, boom: () => { noise(1.6, 2200, 1, 'lowpass', 60); tone(80, 22, 1.4, 1); noise(.5, 5000, .4, 'highpass'); },
    hurt: () => { tone(220, 60, .3, .5, 'sawtooth'); noise(.25, 1800, .6, 'bandpass', 400); }, charge: () => tone(60, 320, .45, .13, 'sawtooth'), step: () => { tone(64, 28, .22, .6); noise(.12, 400, .3); }, roar: () => { tone(48, 74, 1.3, .5, 'sawtooth'); tone(51, 70, 1.3, .4, 'square'); noise(1.2, 300, .35, 'bandpass', 900); },
    tick: () => tone(520, 480, .05, .1, 'triangle'), level: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, .34, .16, 'triangle', i * .09)), gem: () => [880, 1174, 1568].forEach((f, i) => tone(f, f * 1.01, .5, .14, 'sine', i * .08)),
  };
  setInterval(() => { if (!ac || !on || !beatOn || document.hidden) return; const n = beat++ % 8, f = [49, 49, 58.3, 49, 65.4, 49, 58.3, 43.7][n]; tone(f, f * .98, .26, .2, 'sawtooth'); if (n % 2 === 0) tone(90, 34, .16, .32); else noise(.04, 7000, .05, 'highpass'); }, 290);
  return { init, play: n => { if (ac && on && FX[n]) try { FX[n](); } catch { } }, beat: v => beatOn = v, rain: v => { if (rainGain) rainGain.gain.value = v ? .05 : .012; }, set: v => { on = v; if (master) master.gain.value = v ? .5 : 0; } };
})();
