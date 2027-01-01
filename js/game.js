// 게임 규칙과 화면. 문제는 content/ 폴더의 JSON에서만 읽습니다.
{
const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const n in p) n === 'class' ? e.className = p[n] : n.startsWith('on') || n in e ? e[n] = p[n] : e.setAttribute(n, p[n]); e.append(...k.filter(x => x != null)); return e; };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// 수식 표기: \f{분자}{분모}, √{..}, _{..}, ^{..}, _x
function fmt(s) {
  s = esc(s); const grab = (s, i) => { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; if (s[j] === '}' && !--d) break; } return [s.slice(i + 1, j), j + 1]; };
  const go = s => { let o = '', i = 0; while (i < s.length) { if (s.startsWith('\\f{', i)) { const [a, j] = grab(s, i + 2), [b, k] = grab(s, j); o += `<span class="fr"><span>${go(a)}</span><span>${go(b)}</span></span>`; i = k; } else if (s.startsWith('√{', i)) { const [a, j] = grab(s, i + 1); o += `√<span class="rt">${go(a)}</span>`; i = j; } else if ((s[i] === '_' || s[i] === '^') && i + 1 < s.length) { const t = s[i] === '_' ? 'sub' : 'sup'; if (s[i + 1] === '{') { const [a, j] = grab(s, i + 1); o += `<${t}>${go(a)}</${t}>`; i = j; } else { o += `<${t}>${s[i + 1]}</${t}>`; i += 2; } } else o += s[i++]; } return o; };
  return go(s);
}
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const json = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };

// ---------- 저장 ----------
const KEY = 'blackout-save', blank = () => ({ v: 1, xp: 0, stage: {}, shards: {}, wrong: {}, seen: {}, told: {}, limbs: [], sound: true });
let S = blank(), cloud = null, timer = 0, busy = false;
const merge = (a, b) => { const o = { ...blank(), ...a, xp: Math.max(a.xp || 0, b.xp || 0), limbs: [...new Set([...(a.limbs || []), ...(b.limbs || [])])] }; for (const k of ['shards', 'seen']) { o[k] = { ...a[k] }; for (const i in b[k] || {}) o[k][i] = Math.max(o[k][i] || 0, b[k][i]); } o.told = { ...b.told, ...a.told }; o.wrong = { ...((a.xp || 0) >= (b.xp || 0) ? a.wrong : b.wrong) }; o.stage = { ...b.stage }; for (const i in a.stage) o.stage[i] = { clear: a.stage[i].clear || o.stage[i]?.clear || 0, perfect: a.stage[i].perfect || o.stage[i]?.perfect || 0 }; return o; };
try { S = merge(JSON.parse(localStorage.getItem(KEY)) || {}, {}); } catch { }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } clearTimeout(timer); timer = setTimeout(push, 1200); }
async function push() { if (!cloud || busy) return; busy = true; try { await cloud.set(JSON.parse(JSON.stringify(S))); } catch { } busy = false; }
async function connect() { try { if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const d = db.doc(`data/users/${id}/main`), s = await d.get(); if (s.exists) { S = merge(S, s.data()); if (!$('hub').hidden) hub(); } else if (s.metadata?.fromCache) return; cloud = d; save(); } catch { } }

// ---------- 레벨 ----------
const need = n => n <= 5 ? [0, 0, 150, 320, 500, 700][n] : need(5) + (n - 5) * 240 + (n - 5) * (n - 6) * 15;
const level = () => { let n = 1; while (S.xp >= need(n + 1)) n++; return n; };
function gainXp(v) { const a = level(); S.xp += v; if (level() > a) { Sound.play('level'); run && (run.up = level()); } }
const TIERS = [['P1 초입자', 5], ['P1 중급자', 8], ['P1 고급자', 12], ['P2 초월자', 15], ['P3 마스터', 20]];

// ---------- 내용 ----------
let M, CH = {}, QS = {}, run = null, view = 'map', part = null, chap = null;
const chOf = id => M.parts.flatMap(p => p.chapters).find(c => c.id === id);
async function load() { M = await json('content/index.json'); await Promise.all(M.parts.flatMap(p => p.chapters).filter(c => c.file).map(async c => { const d = CH[c.id] = await json(c.file); d.topics.forEach(t => t.qs.forEach(q => { q.ch = c.id; q.t = t.id; QS[q.id] = q; })); })); }
const sid = (c, t) => c + '-' + t, cleared = c => CH[c] && CH[c].topics.every(t => S.stage[sid(c, t.id)]?.clear);
const gemsOf = p => p.chapters.length ? Math.min(...p.chapters.map(c => S.shards[c.id] || 0)) : 0, gems = () => M.parts.reduce((n, p) => n + gemsOf(p), 0);
const chOpen = c => { if (!c.file) return '공개 예정'; const p = M.parts.find(p => p.chapters.includes(c)), i = p.chapters.indexOf(c); if (i && !cleared(p.chapters[i - 1].id)) return `CH ${i}의 보스를 모두 쓰러뜨리면 열립니다`; return level() < c.needLv ? `LV ${c.needLv}부터 들어갈 수 있습니다` : ''; };
const stOpen = (c, i) => { const t = CH[c].topics[i]; if (i && !S.stage[sid(c, CH[c].topics[i - 1].id)]?.clear) return '앞 보스를 먼저 쓰러뜨려야 합니다'; return level() < t.needLv ? `LV ${t.needLv}부터 (현재 LV ${level()})` : ''; };

// ---------- 화면 전환 ----------
const show = id => { for (const k of ['title', 'hub', 'battle']) $(k).hidden = k !== id; $('cv').style.display = id === 'hub' ? 'none' : ''; fit(); id === 'hub' ? Engine.stop() : Engine.start(); };
function fit() { $('cv').style.height = $('battle').hidden ? '100%' : $('stage').clientHeight + 'px'; }
new ResizeObserver(fit).observe($('stage'));
function hub(v = view) {
  view = v; show('hub'); Sound.beat(false); Sound.rain(false); const n = level(), a = need(n), b = need(n + 1); $('lvn').textContent = 'LV ' + n; $('xpb').style.width = (S.xp - a) / (b - a) * 100 + '%'; $('xpt').textContent = `${S.xp - a} / ${b - a}`; $('snd').textContent = S.sound ? '소리 켬' : '소리 끔'; $('snd').setAttribute('aria-pressed', S.sound);
  for (const k of ['map', 'gems', 'notes', 'fixes']) $('v-' + k).hidden = k !== v; for (const q of $('nav').children) q.dataset.v === v ? q.setAttribute('aria-current', 'page') : q.removeAttribute('aria-current');
  ({ map: drawMap, gems: drawGems, notes: drawNotes, fixes: drawFixes })[v]();
}
// 지도. 위치는 화면 비율에 따라 가로형, 세로형 두 벌
const POS = { world: [[[.2, .62], [.45, .72], [.62, .36], [.85, .5]], [[.28, .32], [.72, .46], [.3, .64], [.7, .82]]], part: [[[.1, .62], [.26, .36], [.43, .7], [.59, .4]], [[.28, .32], [.72, .44], [.3, .62], [.7, .8]]] };
const PAL = [{ sea: [20, 34, 38], lo: [44, 54, 47], hi: [112, 116, 98] }, { sea: [22, 34, 34], lo: [40, 52, 47], hi: [104, 116, 104] }];
function drawMap() {
  const r = $('map').getBoundingClientRect(), tall = r.width < r.height * .95 ? 1 : 0, w = r.width, h = r.height, P = part && M.parts.find(p => p.id === part); let items;
  $('back').hidden = !P;
  if (!P) { $('mt').textContent = '어디로 출동할까?'; $('ms').textContent = '불 꺼진 무선국을 하나씩 되살려 중앙 송신소까지 간다.'; items = M.parts.map((p, i) => { const o = p.chapters.filter(c => c.file).length, done = o && o === p.chapters.length && p.chapters.every(c => cleared(c.id)); return { art: ['relay', 'duct', 'radar'][i] || 'hut', b: `PART ${p.no}`, s: p.name ? `${p.name} · ${p.weapon}` : `${p.place} · ${p.weapon}`, e: o ? done ? '복구 완료' : `CH ${o}/${p.chapters.length} 공개` : '개발 중', lock: !o, done, go: () => o ? zoom(() => { part = p.id; chap = null; }, POS.world[tall][i]) : lockNote(`PART ${p.no}`, '아직 내용을 받지 않아 개발 중입니다. 내용을 받으면 이 자리가 열립니다.') }; }); items.push({ art: 'core', b: M.final.name, s: `부위 파괴 ${S.limbs.length}/5`, e: M.final.open ? '도전 가능' : '개발 중', lock: !M.final.open, go: () => M.final.open ? finalPanel() : lockNote(M.final.name, '모든 파트의 내용이 공개되면 열립니다. 100문제를 다섯 부위에 20문제씩 나눠 풀고, 부위마다 16문제를 맞히면 파괴됩니다. 파괴한 부위는 저장됩니다.') }); }
  else { $('mt').textContent = `PART ${P.no} ${P.name}`; $('ms').textContent = `${P.place} · 무기: ${P.weapon}`; items = P.chapters.map((c, i) => { const why = chOpen(c), done = cleared(c.id); return { art: ['hut', 'sub', 'lab', 'relay'][i % 4], b: `CH ${c.no}`, s: c.name, e: !c.file ? '공개 예정' : why ? '잠김' : done ? '복구 완료' : '출동 가능', lock: !!why, done, sel: chap === c.id, go: () => { if (why) { chap = null; lockNote(`CH ${c.no} ${c.name}`, c.file ? why : `공개 예정입니다. 소주제: ${c.topics.join(', ')}`); } else { chap = c.id; chapterPanel(c); } } }; }); }
  const pos = POS[P ? 'part' : 'world'][tall], key = [w | 0, h | 0, part].join(); if ($('terrain').dataset.k !== key) { MapArt.terrain($('terrain'), P ? 4211 + P.no * 77 : 90210, PAL[P ? 1 : 0], P ? .25 : .62); $('terrain').dataset.k = key; }
  const XY = items.map((_, i) => pos[i] || [.1 + .8 * (i % 5) / 4, .3 + .5 * (i % 2)]); $('route').setAttribute('viewBox', `0 0 ${w} ${h}`); let s = ''; for (let i = 1; i < XY.length; i++) { const [a, b] = XY[i - 1], [c, d] = XY[i], on = items[i - 1].done; s += `<path d="M${a * w} ${b * h - 24}C${(a + c) / 2 * w} ${b * h + 26} ${(a + c) / 2 * w} ${d * h - 64} ${c * w} ${d * h - 24}" fill="none" stroke="#0b0f0e" stroke-width="8" opacity=".55"/><path d="M${a * w} ${b * h - 24}C${(a + c) / 2 * w} ${b * h + 26} ${(a + c) / 2 * w} ${d * h - 64} ${c * w} ${d * h - 24}" fill="none" stroke="${on ? '#ffdf9a' : '#aab3a4'}" stroke-width="3" stroke-dasharray="${on ? 0 : '3 9'}" stroke-linecap="round"/>`; } $('route').innerHTML = s;
  $('nodes').replaceChildren(...items.map((n, i) => { const k = el('canvas', { 'aria-hidden': 'true' }), b = el('button', { class: 'node' + (n.lock ? ' lock' : '') + (n.done ? ' done' : ''), onclick: () => { Sound.init(); Sound.play('tick'); n.go(); } }, k, el('div', { class: 'lab' }, el('b', { textContent: n.b }), el('span', { textContent: n.s })), el('em', { textContent: n.e })); b.style.left = XY[i][0] * 100 + '%'; b.style.top = XY[i][1] * 100 + '%'; MapArt.icon(k, n.art, n.done); return b; }));
  if (P && chap) chapterPanel(chOf(chap)); else $('panel').hidden = true;
}
function zoom(fn, at = [.5, .5]) { const m = $('map'); $('panel').hidden = true; m.style.transformOrigin = `${at[0] * 100}% ${at[1] * 100}%`; m.style.transform = part ? 'scale(.7)' : 'scale(2.6)'; m.style.opacity = 0; setTimeout(() => { const back = !!part; fn(); m.style.transition = 'none'; m.style.transform = back ? 'scale(1.5)' : 'scale(.82)'; drawMap(); m.getBoundingClientRect(); m.style.transition = ''; m.style.transform = ''; m.style.opacity = 1; }, 420); }
function panel(...k) { const p = $('panel'); p.replaceChildren(el('button', { class: 'x', textContent: '닫기', onclick: () => { chap = null; p.hidden = true; } }), ...k); p.hidden = false; p.scrollTop = 0; }
const lockNote = (h, t) => panel(el('h3', { textContent: h }), el('p', { textContent: t }));
function chapterPanel(c) {
  const d = CH[c.id], total = d.topics.length, n = d.topics.filter(t => S.stage[sid(c.id, t.id)]?.clear).length;
  panel(el('h3', { textContent: `CH ${c.no} ${c.name}` }), el('p', { textContent: `보스 ${n}/${total} 격파 · 보석 조각 ${S.shards[c.id] || 0}개` }), ...d.topics.map((t, i) => { const why = stOpen(c.id, i), st = S.stage[sid(c.id, t.id)], k = el('canvas', { 'aria-hidden': 'true' }); requestAnimationFrame(() => Engine.portrait(k, t.boss.kind)); return el('div', { class: 'st' + (why ? ' lock' : '') }, k, el('div', {}, el('h4', { textContent: `${i + 1}. ${t.name}` }), el('small', { textContent: why || `${t.boss.name}${st?.perfect ? ' · 완벽 격파' : st?.clear ? ' · 격파' : ''}` }), why ? null : el('div', { class: 'b' }, el('button', { class: 'pri', textContent: st?.clear ? '다시 출동' : '출동', onclick: () => startStage(c.id, i) }), st?.clear || level() < (d.topics[i + 1]?.needLv || 0) ? el('button', { class: 'sec', textContent: '잡몹만', onclick: () => startStage(c.id, i, true) }) : null))); }));
}
function finalPanel() { panel(el('h3', { textContent: M.final.name }), el('p', { textContent: '부위마다 20문제, 16문제를 맞히면 파괴됩니다.' }), ...LIMB.map((l, i) => el('div', { class: 'ch' }, el('span', { textContent: l }), el('b', { textContent: S.limbs.includes(i) ? '파괴됨' : '남음' }))), el('p', {}, el('button', { class: 'pri', textContent: '도전하기', onclick: startFinal }))); }

// ---------- 이야기 ----------
let tell = null;
function story(lines, done) { const box = $('story'); let i = -1, ch = 0, tm; const next = () => { if (ch && ch < lines[i].length) { ch = lines[i].length; $('line').textContent = lines[i]; clearInterval(tm); return; } if (++i >= lines.length) return end(); ch = 1; clearInterval(tm); tm = setInterval(() => { $('line').textContent = lines[i].slice(0, ch); if (++ch > lines[i].length) { ch = lines[i].length; clearInterval(tm); } }, 32); }, end = () => { clearInterval(tm); box.hidden = true; tell = null; Engine.letterbox(false); done(); }; tell = next; box.onclick = next; $('skip').onclick = e => { e.stopPropagation(); end(); }; Engine.letterbox(true); box.hidden = false; next(); }

// ---------- 전투 ----------
const LIMB = ['왼팔', '오른팔', '다리', '몸통', '머리'];
let lock = true, opts = [], cont = null, gen = 0;
function startStage(c, i, grind = false) {
  const t = CH[c].topics[i], hp = [1, 2, 2, 3]; hp.splice(1 + Math.random() * 3 | 0, 0, 0); const id = sid(c, t.id);
  run = { kind: 'stage', c, i, grind, phase: 'mob', mi: 0, mobs: hp.map(h => h ? { hp: h, max: h } : { hp: 1, max: 1, gem: 1 }), hp: 100, combo: 0, used: [], xp0: S.xp, shard: 0, right: 0, total: 0 };
  gen++; Engine.scene(t.scene); Engine.mood('stand'); Sound.rain(true);
  const go = () => { show('battle'); mob(); }; if (S.told[id]) go(); else { show('title'); $('title').hidden = true; Engine.cam(40, 1.12); story(t.intro, () => { S.told[id] = 1; save(); go(); }); }
}
const topic = () => CH[run.c].topics[run.i];
function mob() { const m = run.mobs[run.mi], t = topic(); Engine.cam(0); Engine.mood('fight'); clearQ(); hud(); const g = gen; Engine.spawn({ kind: t.mob.kind, gem: m.gem, scale: .74 + m.max * .05, dmg: 1 - m.hp / m.max }, () => g === gen && ask()); Sound.beat(true); }
function boss() { const t = topic(); run.phase = 'boss'; run.hp = 100; run.combo = 0; run.res = run.res || []; run.bossN = 10; run.miss = 2; clearQ(); hud(); const g = gen, in_ = () => { Engine.mood('fight'); warn(t.boss.name, '보스 · 10문제 중 오답 2개까지'); Engine.letterbox(true); Engine.spawn({ kind: t.boss.kind, boss: 1, dmg: run.res.filter(Boolean).length / 10 }, () => { if (g !== gen) return; Engine.letterbox(false); ask(); }); Sound.beat(true); }; if (run.res.length || S.told[sid(run.c, t.id) + 'b']) in_(); else { Engine.mood('stand'); Engine.clearFoe(); Sound.beat(false); story(t.bossIntro, () => { S.told[sid(run.c, t.id) + 'b'] = 1; in_(); }); } }
function startFinal() { const left = LIMB.map((_, i) => i).filter(i => !S.limbs.includes(i)); if (!left.length) left.push(...LIMB.keys()), S.limbs = []; run = { kind: 'final', phase: 'boss', limb: left[0], hp: 100, combo: 0, used: [], res: [], bossN: M.final.perLimb, miss: M.final.perLimb - M.final.pass, xp0: S.xp, right: 0, total: 0 }; gen++; const g = gen; Engine.scene('final'); show('battle'); clearQ(); hud(); warn(M.final.name, `${LIMB[run.limb]} · ${M.final.perLimb}문제 중 ${M.final.pass}문제`); Engine.mood('fight'); Engine.spawn({ kind: 'final', boss: 1, lost: [...S.limbs] }, () => g === gen && ask()); Sound.beat(true); }
function warn(a, b) { const w = $('warn'); w.hidden = true; w.children[0].textContent = a; w.children[1].textContent = b; void w.offsetWidth; w.hidden = false; setTimeout(() => w.hidden = true, 2100); }
function choose() {
  const fresh = L => { const k = shuffle(L).sort((a, b) => (run.used.includes(a.id) - run.used.includes(b.id)) || ((S.seen[a.id] || 0) - (S.seen[b.id] || 0))); return k[0]; };
  if (run.kind === 'final') return fresh(Object.values(QS)); const t = topic(), m = run.mobs[run.mi];
  if (run.phase === 'mob') { if (m.gem) return fresh(t.qs.filter(q => q.hard)); const back = Object.keys(S.wrong).filter(i => QS[i] && QS[i].ch === run.c && !QS[i].hard && !run.used.includes(i) && CH[run.c].topics.findIndex(x => x.id === QS[i].t) <= run.i); if (back.length && (run.redo || 0) < 3) { run.redo = (run.redo || 0) + 1; return QS[shuffle(back)[0]]; } }
  return fresh(t.qs.filter(q => !q.hard));
}
function clearQ() { lock = true; $('qt').textContent = ''; $('q').textContent = ''; $('opt').replaceChildren(); $('opt').hidden = false; $('exp').hidden = true; cont = null; }
function ask(keep) { const q = keep && run.q ? QS[run.q] : choose(); if (!keep || !run.q) { run.q = q.id; run.used.push(q.id); run.o = shuffle([q.a, ...q.w]); } opts = run.o; const gem = run.phase === 'mob' && run.mobs?.[run.mi].gem, qt = $('qt'); qt.textContent = ''; if (gem) qt.append(el('b', { textContent: '보석 문제 · 맞히면 보석 조각 1개' })); else qt.textContent = run.phase === 'boss' ? `${run.res.length + 1}번째 문제` : S.wrong[q.id] ? '전에 틀린 문제' : topic().name; $('q').innerHTML = fmt(q.q); $('opt').hidden = false; $('exp').hidden = true; $('opt').replaceChildren(...opts.map((v, i) => { const b = el('button', { onclick: () => answer(i) }, el('i', { textContent: i + 1 })); b.insertAdjacentHTML('beforeend', `<span>${fmt(v)}</span>`); return b; })); lock = false; hud(); }
function answer(i) {
  if (lock || !run || !opts[i]) return; lock = true; const q = QS[run.q], ok = opts[i] === q.a, g = gen, boss = run.phase === 'boss'; [...$('opt').children].forEach((b, j) => { b.disabled = true; if (opts[j] === q.a) b.className = 'ok'; else if (j === i) b.className = 'no'; }); S.seen[q.id] = (S.seen[q.id] || 0) + 1; run.total++; run.q = null;
  if (ok) {
    run.right++; run.combo++; if (S.wrong[q.id] && --S.wrong[q.id] <= 0) delete S.wrong[q.id]; const big = run.combo % 3 === 0; let kill = false, label = big ? '강타!' : '명중';
    if (boss) { run.res.push(1); kill = run.res.length >= run.bossN; if (run.kind === 'final') { S.xp += 10; } } else { const m = run.mobs[run.mi]; m.hp = Math.max(0, m.hp - (big ? 2 : 1)); kill = !m.hp; gainXp(10); if (m.gem) { run.shard = 1; S.shards[run.c] = (S.shards[run.c] || 0) + 1; label = '보석 조각!'; } }
    save(); const fin = run.kind === 'final'; Engine.hit(i, { big: big || (boss && kill), kill: kill && !fin, label: boss && kill ? '격파' : label, on: () => { if (g !== gen) return; if (!boss && run.shard && label === '보석 조각!') Sound.play('gem'); Engine.dmg(boss ? run.res.filter(Boolean).length / run.bossN * .95 : 1 - run.mobs[run.mi].hp / run.mobs[run.mi].max, fin ? [...S.limbs] : null); hud(); } });
    Engine.at(kill ? boss ? 2.6 : 1.5 : 1.02, () => { if (g !== gen) return; if (kill) boss ? win() : next(); else ask(); });
  } else {
    run.combo = 0; S.wrong[q.id] = 2; const cost = boss ? run.kind === 'final' ? 20 : 34 : 20; run.hp = Math.max(0, run.hp - cost); if (boss) run.res.push(0); save(); const dead = boss ? run.res.filter(x => !x).length > run.miss : run.hp <= 0; if (dead) run.hp = 0; Engine.hurt({ label: '-' + cost, on: hud });
    Engine.at(1.25, () => { if (g !== gen) return; if (dead) Engine.down(); explain(q, () => { if (dead) return lose(); if (boss && run.res.length >= run.bossN) { if (run.kind === 'final') return win(); clearQ(); Engine.finish(); Engine.at(2.6, () => g === gen && win()); return; } const m = run.mobs?.[run.mi]; if (!boss && m.gem) { m.gem = 0; const f = Engine.foe(); if (f) { f.gem = 0; f.gemAt = null; } } ask(); }); });
  }
}
function explain(q, done) { const d = el('div', {}); d.innerHTML = `<p>정답 <b>${fmt(q.a)}</b></p>${q.f ? `<div class="f">${fmt(q.f)}</div>` : ''}<p>${fmt(q.e)}</p>`; const b = el('button', { class: 'pri', textContent: '계속 (Enter)', onclick: () => { cont = null; done(); } }); $('opt').hidden = true; $('exp').replaceChildren(d, b); $('exp').hidden = false; cont = b.onclick; b.focus({ preventScroll: true }); }
function next() { clearQ(); const g = gen; if (++run.mi < run.mobs.length) { hud(); Engine.advance(() => g === gen && mob()); } else if (run.grind) result(true); else { run.mi = run.mobs.length - 1; Engine.advance(() => g === gen && boss()); } }
function hud() {
  if (!run) return; $('pn').textContent = `무선설비기사 LV ${level()} · HP ${run.hp}`; $('ph').style.width = run.hp + '%'; $('ph').parentNode.classList.toggle('low', run.hp <= 40); $('combo').textContent = run.combo > 1 ? `${run.combo}연속 정답` : ''; const cell = a => $('eh').replaceChildren(...a.map(k => el('i', { class: k })));
  if (run.phase === 'mob') { const m = run.mobs[run.mi]; $('en').textContent = topic().mob.name + (m.gem ? ' · 보석 보유' : ''); cell(Array.from({ length: m.max }, (_, i) => i < m.hp ? '' : 'off')); $('prog').textContent = `잡몹 ${run.mi + 1} / ${run.mobs.length}`; }
  else { const w = run.res.filter(x => !x).length; $('en').textContent = run.kind === 'final' ? `${M.final.name} · ${LIMB[run.limb]}` : topic().boss.name; cell(Array.from({ length: run.bossN }, (_, i) => run.res[i] === 1 ? 'off' : run.res[i] === 0 ? 'miss' : '').reverse()); $('prog').textContent = `오답 ${w} / ${run.miss}`; }
}
function win() {
  if (run.kind === 'final') { const l = run.limb; S.limbs.push(l); gainXp(200); Engine.dmg(.9, [...S.limbs]); const end = S.limbs.length >= 5; if (end) { Engine.finish(); } else Engine.limb(LIMB[l] + ' 파괴'); save(); const g = gen; clearQ(); return Engine.at(2.6, () => g === gen && modal(end ? '잡음이 멎었다' : `${LIMB[l]} 파괴`, end ? '다섯 부위를 모두 부쉈습니다. 도시의 모든 수신기가 다시 켜집니다.' : `파괴한 부위는 저장됩니다. 남은 부위 ${5 - S.limbs.length}개.`, [['맞힌 문제', `${run.right} / ${run.bossN}`]], [[end ? '지도로' : '다음 부위', end ? home : startFinal], ...(end ? [] : [['지도로', home, 1]])])); }
  const id = sid(run.c, topic().id), perfect = run.res.every(Boolean), first = !S.stage[id]?.clear; S.stage[id] = { clear: 1, perfect: perfect || S.stage[id]?.perfect ? 1 : 0 }; gainXp(first ? 100 : 40); if (perfect) gainXp(50); run.perfect = perfect; save(); clearQ(); Sound.beat(false); Engine.mood('stand'); first ? story(topic().outro, () => result(false)) : result(false);
}
function result(grind) {
  const t = topic(), c = run.c, i = run.i, rows = [['맞힌 문제', `${run.right} / ${run.total}`], ['경험치', `+${S.xp - run.xp0}`]]; if (run.up) rows.push(['레벨 업', `LV ${run.up}`]); if (run.perfect) rows.push(['10문제 모두 정답', '+50 포함']); if (run.shard) rows.push(['보석 조각', '+1', 'g']);
  const nx = CH[c].topics[i + 1], why = nx && stOpen(c, i + 1), P = M.parts.find(p => p.chapters.some(x => x.id === c)), nc = P.chapters[P.chapters.findIndex(x => x.id === c) + 1], b = []; let s = grind ? `${t.name} 잡몹 구간을 정리했습니다.` : `${t.boss.name}${(t.boss.name.charCodeAt(t.boss.name.length - 1) - 44032) % 28 > 0 ? '을' : '를'} 멈춰 세웠습니다.`;
  if (nx && !why) b.push([`다음: ${nx.name}`, () => startStage(c, i + 1)]); else if (why && S.stage[sid(c, t.id)]?.clear) { s += ` 다음 스테이지는 LV ${nx.needLv}부터입니다.`; b.push(['잡몹 구간 반복', () => startStage(c, i, true)]); } else if (!nx && nc && !nc.file) s += ` CH ${nc.no}은 공개 예정입니다.`; else if (!nx && nc && level() < nc.needLv) s += ` CH ${nc.no}은 LV ${nc.needLv}부터입니다.`;
  Sound.beat(false); modal(grind ? '구간 정리' : run.perfect ? '완벽 격파' : '격파', s, rows, [...b, ['지도로', home, b.length]]);
}
function lose() { clearQ(); Sound.beat(false); const r = run, b = r.phase === 'boss', again = r.kind === 'final' ? startFinal : b ? () => { gen++; r.res = []; r.q = null; r.used = []; run = r; Engine.scene(topic().scene); closeModal(); boss(); } : () => startStage(r.c, r.i, r.grind); modal('쓰러졌다', r.kind === 'final' ? `오답이 ${r.miss}개를 넘었습니다. 이미 파괴한 부위는 그대로입니다.` : b ? '세 번째 오답입니다. 보스는 다시 10문제로 도전합니다.' : 'HP가 0이 되었습니다. 이 구간을 처음부터 다시 시작합니다.', [['맞힌 문제', `${r.right} / ${r.total}`], ['틀린 문제', '오답 노트에 저장']], [['다시 도전', again], ['지도로', home, 1]]); }
function home() { gen++; closeModal(); if (run && run.c) { part = M.parts.find(p => p.chapters.some(x => x.id === run.c)).id; chap = run.c; } run = null; $('warn').hidden = true; $('story').hidden = true; tell = null; save(); hub('map'); }
function modal(h, s, rows, btns) { $('warn').hidden = true; $('mbox').replaceChildren(el('h2', { textContent: h }), el('p', { class: 's', textContent: s }), el('ul', {}, ...rows.map(([a, b, c]) => el('li', { class: c || '' }, el('span', { textContent: a }), el('b', { textContent: b })))), el('div', { class: 'b' }, ...btns.map(([t, f, x]) => el('button', { class: x ? 'sec' : 'pri', textContent: t, onclick: () => { closeModal(); f(); } })))); $('modal').hidden = false; $('mbox').querySelector('button').focus(); }
const closeModal = () => $('modal').hidden = true;

// ---------- 보석, 오답 노트, 정정 ----------
function gemSvg(p) { const n = Math.max(3, p.chapters.length || 4), pt = (i, r) => { const a = i / n * 6.2832 - 1.5708; return [150 + Math.cos(a) * r, 150 + Math.sin(a) * r * (Math.sin(a) > 0 ? 1.12 : .92)]; }, g = gemsOf(p), c = ['#9be0d3', '#4d9c92', '#2f6f69', '#6fbfb2', '#3c857d']; let s = ''; for (let i = 0; i < n; i++) { const h = (S.shards[p.chapters[i]?.id] || 0) > g, A = pt(i, 128), B = pt(i + 1, 128), C = pt(i + .5, 128 * (n < 6 ? .94 : 1)), a = pt(i, 62), b = pt(i + 1, 62); s += `<polygon points="${[A, C, B, b, a].join(' ')}" fill="${h ? c[i % 5] : '#0f1211'}" stroke="${h ? '#161a18' : '#59655f'}" stroke-width="3" ${h ? '' : 'stroke-dasharray="6 6"'}/><polygon points="${[a, b, [150, 150]].join(' ')}" fill="${h ? c[(i + 1) % 5] : '#0f1211'}" stroke="${h ? '#161a18' : '#59655f'}" stroke-width="2"/>`; } return `<svg viewBox="0 0 300 310" role="img" aria-label="PART ${p.no} 보석 조각 현황">${s}</svg>`; }
function drawGems() {
  const n = gems(), now = TIERS.filter(t => n >= t[1]).pop(), nx = TIERS.find(t => n < t[1]), v = $('v-gems'); v.replaceChildren(el('h2', { textContent: now ? now[0] : '아직 등급이 없습니다' }), el('p', { class: 'lead', textContent: `완성한 보석 ${n}개${nx ? `, ${nx[0]}까지 ${nx[1] - n}개` : ''}. 한 번 출동할 때 보석 문제가 하나 나오고, 한 파트의 모든 챕터에서 조각을 1개씩 모으면 보석 1개가 됩니다.` }));
  const L = el('div', {}), T = el('div', {}); M.parts.filter(p => p.chapters.length).forEach(p => { L.insertAdjacentHTML('beforeend', gemSvg(p)); L.append(el('h3', { textContent: `PART ${p.no} 보석 ${gemsOf(p)}개` }), ...p.chapters.map(c => el('div', { class: 'ch' }, el('span', { textContent: `CH ${c.no} ${c.name}` }), el('b', { textContent: c.file ? `조각 ${S.shards[c.id] || 0}개` : '공개 예정' })))); });
  TIERS.forEach(([a, k]) => { const u = el('u'); u.style.width = Math.min(100, n / k * 100) + '%'; T.append(el('div', { class: 'tier' + (now && now[0] === a ? ' now' : '') }, el('b', { textContent: a }), el('i', {}, u), el('b', { textContent: k + '개' }))); }); v.append(el('div', { class: 'gem' }, L, T));
}
const card = (h, ...k) => { const a = el('div', {}), b = el('div', {}); a.innerHTML = h; b.innerHTML = k.join(''); return el('div', { class: 'card' }, a, b); };
function drawNotes() { const ids = Object.keys(S.wrong).filter(i => QS[i]), v = $('v-notes'); v.replaceChildren(el('h2', { textContent: ids.length ? `다시 볼 문제 ${ids.length}개` : '틀린 문제가 없습니다' }), el('p', { class: 'lead', textContent: '틀린 문제는 같은 챕터의 잡몹 구간에서 다시 나오고, 두 번 맞히면 여기서 사라집니다.' }), ...ids.map(i => { const q = QS[i]; return card(`<small>${esc(CH[q.ch].topics.find(t => t.id === q.t).name)}</small><h3>${fmt(q.q)}</h3>`, `<p><b>${fmt(q.a)}</b></p>`, q.f ? `<div class="f">${fmt(q.f)}</div>` : '', `<small>${fmt(q.e)}</small>`); })); }
function drawFixes() { const v = $('v-fixes'); v.replaceChildren(el('h2', { textContent: '받은 자료에서 고친 내용' }), el('p', { class: 'lead', textContent: '게임 문제에는 고친 내용이 들어가 있습니다. 확인이 필요한 내용은 문제로 내지 않았습니다.' })); for (const c of M.parts.flatMap(p => p.chapters)) { const d = CH[c.id]; if (!d) continue; v.append(...(d.fixes || []).map(f => card(`<small>CH ${c.no} · ${fmt(f.where)}</small><p class="old">${fmt(f.old)}</p><p class="new">${fmt(f.new)}</p>`, `<p>${fmt(f.why)}</p>`))); if (d.holds?.length) v.append(el('h3', { class: 'sub', textContent: '교재 확인이 필요한 내용' }), ...d.holds.map(f => card(`<small>CH ${c.no} · ${fmt(f.where)}</small><p class="new">${fmt(f.old)}</p>`, `<p>${fmt(f.why)}</p>`))); } }

// ---------- 입력 ----------
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const n = /^(Digit|Numpad)[1-4]$/.test(e.code) ? +e.code.slice(-1) : /^[1-4]$/.test(e.key) ? +e.key : 0;
  if (!$('modal').hidden) return; if (tell) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tell(); } if (e.key === 'Escape') $('skip').click(); return; }
  if (!$('battle').hidden) { if (n) { e.preventDefault(); Sound.init(); answer(n - 1); } else if (cont && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cont(); } return; }
  if (!$('title').hidden && e.key === 'Enter') { e.preventDefault(); $('go').click(); } else if (!$('hub').hidden && view === 'map' && n) $('nodes').children[n - 1]?.click(); else if (!$('hub').hidden && e.key === 'Escape') { if (!$('panel').hidden) { chap = null; $('panel').hidden = true; } else if (part) $('back').click(); }
});
$('nav').onclick = e => e.target.dataset.v && hub(e.target.dataset.v); $('brand').onclick = () => { part = chap = null; hub('map'); }; $('back').onclick = () => zoom(() => { part = chap = null; });
$('snd').onclick = () => { S.sound = !S.sound; Sound.init(); Sound.set(S.sound); save(); $('snd').textContent = S.sound ? '소리 켬' : '소리 끔'; $('snd').setAttribute('aria-pressed', S.sound); };
$('quit').onclick = () => { const g = gen; modal('지도로 나갈까?', '이번 출동의 진행은 사라지고, 얻은 경험치와 보석 조각은 남습니다.', [], [['계속 싸우기', () => { }], ['나가기', () => g === gen && home(), 1]]); };
$('go').onclick = () => { Sound.init(); Sound.set(S.sound); hub('map'); }; let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => !$('hub').hidden && view === 'map' && drawMap(), 200); });

// ---------- 시작 ----------
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ run, part, chap, view, at: $('battle').hidden ? $('hub').hidden ? 'title' : 'hub' : 'battle' }));
async function boot(d) {
  Engine.init($('cv')); Engine.scene('yard'); Engine.mood('stand'); Engine.cam(-40); show('title'); Sound.set(S.sound); if (S.xp) $('go').textContent = '이어하기';
  try { await load(); } catch { $('go').textContent = '내용을 불러오지 못했습니다. 새로고침해 주세요'; $('go').disabled = true; return; }
  Engine.silhouette({ kind: 'trans', boss: 1 }); connect();
  if (d?.at === 'hub') { part = d.part; chap = d.chap; hub(d.view); } else if (d?.at === 'battle' && d.run && (d.run.kind === 'final' || CH[d.run.c]?.topics[d.run.i])) { run = d.run; gen++; run.q = null; Engine.scene(run.kind === 'final' ? 'final' : topic().scene); show('battle'); if (run.kind === 'final') startFinal(); else if (run.phase === 'boss' && run.res.length < 10) boss(); else if (run.mobs[run.mi].hp > 0) mob(); else home(); }
}
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.__game = { S: () => S, run: () => run, M: () => M, QS, home, startFinal, opts: () => opts, lock: () => lock };
}
