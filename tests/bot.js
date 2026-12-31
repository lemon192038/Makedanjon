// バランス確認用の自動プレイヤー。直接実行すると難易度・方針別の経過を表示する。
const D = require('../js/data.js'), Sim = require('../js/sim.js'), { W, H, T, at, pos, INF } = Sim;
function digTo(S, goal) { // 岩を通ってでも goal へ至る最短路を掘る
  const f = Sim.field(S, goal, 'd'), m = Sim.field(S, Sim.THR, 'm'); let c = -1, b = INF; for (let i = W * 4; i < Sim.N; i++) if (m[i] < INF && f[i] < b) { b = f[i]; c = i; }
  for (let g = 0; c >= 0 && c !== goal && g < 200; g++) { let n = -1, v = f[c]; const p = pos(c); for (const [a, e] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const q = at(p.x + a, p.y + e); if (Sim.inb(p.x + a, p.y + e) && f[q] < v) { v = f[q]; n = q; } } if (n < 0) break; c = n; if (S.tiles[c] !== T.FLOOR) Sim.job(S, 'dig', c); }
}
// 人が狙って攻撃ボタンを押す代わり。近い敵へ向きを合わせて振る
function fight(S) { const k = S.king; if (k.dead) return; const v = [...S.foes.filter(f => !f.gone && !f.st.trade), ...S.units.filter(u => u.side === 'wild' && !u.cow && u.hp > 0)].filter(u => Sim.dist(u, k) < 1.8).sort((a, b) => Sim.dist(a, k) - Sim.dist(b, k))[0]; Sim.attack(S, !!v, v ? v.x - k.x : 0, v ? v.y - k.y : 0); }
function think(S, o) {
  while (S.pend) Sim.choosePerk(S, Sim.perkChoices(S)[0]);
  if (S.day <= 2 && !S.roomed) { S.roomed = 1; for (let y = 10; y < 14; y++) for (let x = 40; x < 48; x++) Sim.job(S, 'dig', at(x, y)); }
  if (Object.keys(S.jobs).length < 4 && S.gold > 30) { // 近い鉱脈 → 次の天然ダンジョン
    const m = Sim.field(S, Sim.THR, 'd'), ore = []; for (let i = 0; i < Sim.N; i++) if (S.seen[i] && [T.GOLD, T.GEM, T.MANA].includes(S.tiles[i]) && m[i] < 260) ore.push(i); ore.sort((a, b) => m[a] - m[b]);
    const L = S.lairs.find(l => l.state === 'hidden'), held = S.lairs.some(l => l.state === 'wild'); if (L && !held && S.king.lv >= 2 + L.id * 1.5) digTo(S, at(L.x, L.y));
    else if (ore.length) for (const i of ore.slice(0, 3)) { digTo(S, i); Sim.job(S, 'dig', i); } else { const l = S.lairs.filter(l => l.state === 'hidden')[0]; if (l) digTo(S, at(l.x, l.y)); }
  }
  if (S.imps.length < 6 && S.gold > 250) Sim.hireImp(S);
  const path = Sim.route(S).filter(i => !Sim.spotErr(S, i)), trapN = Object.values(S.objs).filter(q => q.paid && D.OBJ[q.k].tab === 'trap').length;
  const side = Object.keys(S.objs).length, room = k => { const f = Sim.field(S, Sim.THR, 'm'); let b = -1; const on = new Set(Sim.route(S)); for (let i = W * 4; i < Sim.N; i++) if (f[i] < 40 && !on.has(i) && !Sim.spotErr(S, i)) { b = i; break; } return b < 0 ? 'x' : Sim.place(S, k, b); };
  for (let g = 0; g < 6 && S.gold > 80; g++) {
    if (Sim.count(S, 'chest') < o.chests && !room('chest')) continue;
    if (o.policy === 'capture' && !Sim.count(S, 'prison') && !room('prison')) continue;
    if (trapN + g < 4 + S.king.lv && path.length > 3) { const k = ['flame', 'chain', 'swamp', 'spike'].filter(k => Sim.unlocked(S, k)); if (!Sim.place(S, k[(trapN + g) % k.length], path[(trapN + g) * 3 % path.length])) continue; }
    const ms = Object.keys(D.MON).filter(k => Sim.unlocked(S, k) && Sim.price(S, k) < Math.max(100, S.gold * .7)).sort((a, b) => D.MON[b].cost / D.MON[b].cap - D.MON[a].cost / D.MON[a].cap); if (!ms.length) break; if (Sim.capUsed(S) + D.MON[ms[0]].cap > Sim.cap(S)) { if (room('nest')) break; continue; }
    const hf = Sim.field(S, at(48, 9), 'm'); let spot = -1, bd = 25; for (let i = W * 4; i < Sim.N; i++) if (hf[i] < bd && !Sim.spotErr(S, i)) { bd = hf[i]; spot = i; }
    if (spot < 0 || Sim.place(S, ms[g % Math.min(3, ms.length)], spot)) break;
  }
  if (S.gold > 700) for (const i in S.objs) if (['chest', 'nest', 'spike', 'flame', 'chain'].includes(S.objs[i].k)) Sim.upgrade(S, +i);
  for (const u of S.units) if (u.side === 'mine' && !u.temp && D.MON[u.k].up && u.lv >= Sim.evoLv(u) && S.gold > Sim.evoCost(u) + 60) Sim.evolve(S, u.id);
  while (S.guests.length && !Sim.hire(S, 0)); if (S.gold > 150 && Sim.charm(S) < 60) for (const k of ['ritual', 'gargoyle', 'candle']) if (Sim.unlocked(S, k) && Sim.count(S, k) < 2) { room(k); break; }
  if (!S.foes.length && S.units.length > 9) for (const k of Object.keys(D.TRIP).reverse()) { const t = Sim.tripReady(S).slice(-5); if (Sim.tripOdds(k, t) > .7 && !Sim.sendTrip(S, k, t.map(u => u.id))) break; }
  for (const u of Sim.mine(S)) if (S.gold > 300 && u.lv < 4 && !u.down) { Sim.gift(S, u.id, Sim.favOf(u)); break; }
  for (const u of S.units) if (u.cow && !Sim.tame(S, u.id)) break;
  const l = S.lairs.find(l => l.state === 'wild'), foe = S.foes.filter(f => f.y > 3 && !f.st.trade).sort((a, b) => Sim.dist(a, S.king) - Sim.dist(b, S.king))[0], k = S.king;
  if (S.units.length) Sim.rally(S, !foe && !!l && k.hp > k.max * .5);
  if (k.hp < k.max * .4) Sim.order(S, Sim.THR); else if (foe) { Sim.order(S, Sim.cell(foe)); if (Sim.dist(foe, k) < 5) Sim.cast(S, 'fire', foe.x, foe.y); } else if (l) { const w = S.units.filter(u => u.side === 'wild' && u.lair === l.id && !u.cow)[0]; if (w && k.hp > k.max * .7) Sim.order(S, Sim.cell(w)); }
  for (const p of S.prisoners.keys()) { if (Sim.corrupt(S, p)) Sim.ransom(S, p); break; }
  for (const e of S.ents) if (e.known && e.hp < Sim.gateMax(e) && S.gold > 300) Sim.fixGate(S, e);
}
function run(diff, seed, o = {}, days = 20) {
  o = { policy: 'kill', chests: 1, ...o }; const rnd = Math.random; Math.random = Sim.rng(seed);
  try {
    const S = Sim.create(diff, seed), log = []; S.policy = o.policy; let n = 0, max = 0;
    while (!S.over && S.day <= days) { if (n++ % 20 === 0 && !o.idle) think(S, o); if (!o.idle) fight(S); Sim.step(S, .05); S.fx.length = 0; S.dirty.length = 0; max = Math.max(max, S.foes.length); if (S.day % 3 === 0 && log.length < S.day / 3) log.push(`d${S.day}:危${S.danger | 0}名${S.fame | 0}金${S.gold}Lv${S.king.lv}枠${Sim.capUsed(S)}核${S.core | 0}巣${Sim.owned(S).length}`); }
    return { over: S.over, day: S.day, maxFoes: max, goals: Object.keys(S.goals), stats: S.stats, log, S };
  } finally { Math.random = rnd; }
}
module.exports = { run, digTo, fight };
if (require.main === module) { const [, , d = 'normal', p = 'kill', c = 1, days = 20] = process.argv; for (let s = 1; s <= 3; s++) { const t = Date.now(), r = run(d, s, { policy: p, chests: +c }, +days); console.log(d, p, s, r.over ? '陥落' : '存続', r.day + '日', '最大' + r.maxFoes + '人', r.goals.join(), JSON.stringify(r.stats), '\n  ' + r.log.join(' '), (Date.now() - t) + 'ms'); } }
