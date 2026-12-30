// バランス確認用の自動プレイヤー。直接実行すると難易度別の結果を表示する。
const D = require('../js/data.js'), Sim = require('../js/sim.js');
function build(S) {
  const path = Sim.route(S).slice(6, -3), best = Object.keys(D.MON).filter(k => D.MON[k].day <= S.day).reverse();
  for (let g = 0; g < 60; g++) {
    const free = path.filter(i => !Sim.spotErr(S, i)); if (free.length < 2) break;
    const pick = f => free[Math.floor(free.length * f)];
    const traps = ['flame', 'chain', 'swamp', 'spike'].filter(k => D.OBJ[k].day <= S.day);
    const nT = Object.values(S.objs).filter(o => D.OBJ[o.k].tab === 'trap').length;
    if (nT < S.mons.length * 1.3) { if (Sim.place(S, traps[g % traps.length], pick(.45 + (g % 5) * .1))) break; continue; }
    if (Sim.capUsed(S) + D.MON[best[0]].cap > Sim.cap(S)) {
      // 巣穴は通路の脇を掘って置く
      const n = path.flatMap(i => [i + 1, i - 1, i + Sim.W, i - Sim.W]).find(i => S.tiles[i] === 0 && !Sim.dig(S, i));
      if (n == null || Sim.place(S, 'nest', n)) break; continue;
    }
    const k = best.slice(0, 3)[g % Math.min(3, best.length)];
    if (Sim.place(S, k, pick(.6))) break;
  }
  for (const i in S.objs) if (S.gold > 500 && D.OBJ[S.objs[i].k].tab === 'trap') Sim.upgrade(S, +i);
}
function runBot(diff, seed) {
  // 罠解除や攻撃タイミングの乱数も固定し、結果を再現可能にする
  const rnd = Math.random; Math.random = Sim.rng(seed);
  try {
    const S = Sim.create(diff, seed), log = [];
    while (S.phase !== 'over' && S.phase !== 'won') {
      while (S.pend) Sim.choosePerk(S, Sim.perkChoices(S)[0]);
      build(S); Sim.start(S); let n = 0;
      while (S.phase === 'battle') {
        Sim.step(S, .05); S.fx.length = 0; if (++n > 12000) return { day: S.day, stuck: true };
        if (S.phase === 'battle' && n % 20 === 0) {
          const h = S.run.heroes.slice().sort((a, b) => Sim.field(S, Sim.THR, 'm')[Sim.cell(a)] - Sim.field(S, Sim.THR, 'm')[Sim.cell(b)])[0];
          if (h) { if (S.run.king.hp > S.run.king.max * .35) Sim.order(S, Sim.cell(h)); else Sim.order(S, Sim.THR); Sim.cast(S, 'fire', h.x, h.y); }
        }
      }
      log.push(Math.round(n / 20) + 's/' + S.core);
    }
    return { won: S.phase === 'won', day: S.day, kills: S.stats.kills, gold: S.gold, log: log.join(' ') };
  } finally { Math.random = rnd; }
}
module.exports = { runBot };
if (require.main === module) for (const d of ['easy', 'normal', 'hard']) for (let s = 1; s <= 6; s++) console.log(d, s, JSON.stringify(runBot(d, s)));
