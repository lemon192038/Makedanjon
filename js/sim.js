// ゲームの規則。DOM・描画に依存しない(node でテストできる)。
// 状態 S は丸ごと保存できる JSON。fx / fields / ver / shots だけが一時データ(列挙されない)。
const Sim = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const { W, H } = D, N = W * H, INF = 1e6, N4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const T = { ROCK: 0, FLOOR: 1, BED: 2, GOLD: 3, MANA: 4, GEM: 5, WATER: 6, LAVA: 7, WALL: 8 };
  const at = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H, pos = i => ({ x: i % W, y: i / W | 0 });
  const THR = at(...D.THRONE), GATE = 2; // GATE: 入口の門がある行
  const cell = u => at(Math.round(u.x), Math.round(u.y));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

  // ---------- 世界の生成 ----------
  function create(diff = 'normal', seed = Math.random() * 1e9 | 0, tut = false) {
    const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), tiles = Array(N).fill(T.ROCK);
    const S = { v: 2, seed, diff, t: 0, day: 1, gold: D.DIFF[diff].gold, mana: 60, danger: 0, fame: 0, policy: 'kill', tiles, seen: Array(N).fill(0), objs: {}, jobs: {}, imps: [], units: [], foes: [],
      king: { king: 1, x: D.THRONE[0], y: D.THRONE[1] - 1, hp: D.KING.hp, max: D.KING.hp, cd: 0, dest: null, dead: 0, face: 1, lv: 1, xp: 0, perks: {} }, pend: 0, core: 500, over: false,
      ents: [], lairs: [], wait: [], incoming: [], grps: {}, prisoners: [], corpses: 0, bosses: [], goals: {}, cds: {},
      clock: { stray: .3, adv: .9, bounty: 1, army: 1, thief: 1, trade: .7, wander: .6 }, stats: { kills: 0, bosses: 0, escaped: 0, captured: 0, tamed: 0, dug: 0, stolen: 0 }, log: [], uid: 1, unpaid: false, last: {} };
    const put = (x, y, t, only) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && (only == null || tiles[at(x, y)] === only)) tiles[at(x, y)] = t; };
    const blob = (cx, cy, n, t, only) => { let x = cx, y = cy; for (let i = 0; i < n; i++) { put(x, y, t, only); const [a, b] = N4[ri(0, 3)]; x = clamp(x + a, cx - 5, cx + 5); y = clamp(y + b, cy - 4, cy + 4); } };
    const cave = (cx, cy, R) => { for (let k = 0; k < 7; k++) { const a = r() * 7, q = k ? R * .55 : 0, x0 = cx + Math.cos(a) * q, y0 = cy + Math.sin(a) * q * .8, rr = R * (.4 + r() * .25); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (Math.hypot(cx + x - x0, cy + y - y0) < rr) put(cx + x, cy + y, T.FLOOR); } };
    for (let i = 0; i < 9; i++) blob(ri(6, W - 7), ri(26, H - 6), 60, i % 2 ? T.LAVA : T.WATER);
    for (let i = 0; i < 55; i++) blob(ri(3, W - 4), ri(5, H - 4), ri(3, 9), T.BED, T.ROCK);
    // 鉱脈は深いほど大きい
    for (let i = 0; i < 74; i++) { const y = ri(5, H - 4); blob(ri(3, W - 4), y, ri(5, 9 + y / 5 | 0), T.GOLD, T.ROCK); }
    for (let i = 0; i < 26; i++) blob(ri(3, W - 4), ri(8, H - 4), ri(3, 8), T.MANA, T.ROCK);
    for (let i = 0; i < 20; i++) blob(ri(3, W - 4), ri(34, H - 4), ri(2, 6), T.GEM, T.ROCK);
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!x || y < 3 || x === W - 1 || y === H - 1) tiles[at(x, y)] = T.BED;
    const mouth = (x, known) => { for (let y = 0; y < 3; y++) for (let k = -1; k < 2; k++) tiles[at(x + k, y)] = T.FLOOR; S.ents.push({ x, w: 3, closed: false, lv: 1, hp: 1200, known, cd: 0 }); };
    const [tx, ty] = D.THRONE;
    for (const l of D.LAIR) {
      const lx = l.x + ri(-2, 2), ly = clamp(l.y + ri(-2, 2), 11, H - 8), L = { ...l, x: lx, y: ly, id: S.lairs.length, state: 'hidden', t: 0 }; S.lairs.push(L);
      if (l.maze) {
        const w = 6, h = 4, x0 = lx - w, y0 = ly - h, seen = new Set(), st = [[0, 0]]; for (let y = -1; y <= h * 2 + 1; y++) for (let x = -1; x <= w * 2 + 1; x++) put(x0 + x, y0 + y, T.ROCK); seen.add('0,0'); put(x0, y0, T.FLOOR);
        while (st.length) { const [x, y] = st.at(-1), o = N4.filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a <= w && y + b <= h && !seen.has([x + a, y + b] + '')); if (!o.length) { st.pop(); continue; } const [a, b] = o[ri(0, o.length - 1)]; seen.add([x + a, y + b] + ''); put(x0 + x * 2 + a, y0 + y * 2 + b, T.FLOOR); put(x0 + (x + a) * 2, y0 + (y + b) * 2, T.FLOOR); st.push([x + a, y + b]); }
        for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) put(lx + x, ly + y, T.FLOOR);
      } else cave(lx, ly, l.r);
      if (l.mouth) { mouth(lx, false); for (let y = 3; y <= ly; y++) put(lx, y, T.FLOOR); }
      S.objs[at(lx, ly)] = { k: 'den', lv: 1, paid: 0, lair: L.id };
      const f = localFloor(tiles, at(lx, ly), l.maze ? 18 : 6).filter(i => i !== at(lx, ly)); L.spots = f.length;
      S.objs[f[f.length - 1]] = { k: 'cache', lv: 1, paid: 0, gold: l.loot, mana: 15 + l.lv * 8 };
      for (let n = 0; n < l.n; n++) addUnit(S, n ? breed(l.k, L.id, r) : l.boss, 'wild', n ? f[ri(0, f.length - 2)] : f[0], { lv: l.lv + (n ? 0 : 2), lair: L.id, lead: n ? 0 : 1 });
    }
    // 小洞窟: 秘宝・はぐれ魔物・遺構
    for (let n = 0, g = 0; n < 13 && g < 300; g++) {
      const x = ri(5, W - 6), y = ri(9, H - 6); if (S.lairs.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 6) || (Math.abs(x - tx) < 7 && y < ty + 6)) continue;
      cave(x, y, 2); put(x, y, T.FLOOR); const i = at(x, y), f = localFloor(tiles, i, 3), dp = y / H; n++;
      const o = n % 3; S.objs[i] = o === 0 ? { k: r() < .5 ? 'spring' : 'altar', lv: 1, paid: 0 } : { k: 'cache', lv: 1, paid: 0, gold: Math.round(50 + dp * 260), mana: 20 };
      if (o < 2 && f.length > 1) addUnit(S, breed(pick2(r, dp < .35 ? ['slime', 'goblin', 'bat', 'wolf', 'spider'] : dp < .65 ? ['skeleton', 'orc', 'wolf', 'spider'] : ['orc', 'warlock', 'minotaur', 'spider', 'wolf']), dp * 7, r), 'wild', f[1], { lv: 1 + Math.round(dp * 5) });
    }
    const pre = [];
    mouth(tx, true); for (let y = 3; y < ty; y++) pre.push(at(tx, y)); for (let y = ty - 2; y <= ty + 1; y++) for (let x = tx - 2; x <= tx + 2; x++) pre.push(at(x, y));
    for (const i of pre) tiles[i] = T.FLOOR;
    // 最初の一歩になる鉱脈を必ず近くに置き、玉座の周りは掘れない岩盤をなくす
    for (let y = 3; y < ty + 5; y++) for (let x = tx - 9; x <= tx + 9; x++) if (tiles[at(x, y)] === T.BED) tiles[at(x, y)] = T.ROCK;
    for (const [x, y] of [[tx - 5, 9], [tx - 6, 9], [tx - 6, 10], [tx + 6, 13], [tx + 7, 13], [tx + 7, 12]]) tiles[at(x, y)] = T.GOLD;
    init(S); for (const i of pre) reveal(S, i, 5); for (let y = 0; y < 3; y++) reveal(S, at(tx, y), 4);
    for (let i = 0; i < 3; i++) addImp(S);
    if (tut) { for (let y = 8; y < 21; y++) for (let x = 27; x < tx; x++) if (tiles[at(x, y)] === T.BED) tiles[at(x, y)] = T.ROCK; S.tut = { n: 0, t: 0, base: 0 }; } // 最初の巣まで必ず掘り進められる
    say(S, '魔王の間が目覚めた。まだ誰もこの地を知らない'); return S;
  }
  // 系統の中から個体を選ぶ。deep(0〜8)が大きいほど上位種が混じる
  function breed(k, deep, r = Math.random) { const l = D.KIN[D.MON[k]?.fam || k].list, lo = Math.max(0, (D.MON[k]?.rank || 1) - (D.MON[k]?.fam === 'dragon' ? 3 : 1)), q = r(); return l[Math.min(l.length - 1, lo + (q < .07 + deep * .02 ? 2 : q < .25 + deep * .05 ? 1 : 0))][0]; }
  const pick2 = (r, a) => a[Math.floor(r() * a.length)];
  function localFloor(tiles, c, R) { const q = [c], d = new Map([[c, 0]]); for (let h = 0; h < q.length; h++) { const { x, y } = pos(q[h]); if (d.get(q[h]) >= R) continue; for (const [a, b] of N4) { const n = at(x + a, y + b); if (inb(x + a, y + b) && tiles[n] === T.FLOOR && !d.has(n)) { d.set(n, d.get(q[h]) + 1); q.push(n); } } } return q; }
  function init(S) {
    for (const [k, v] of [['fx', []], ['fields', new Map()], ['ver', 1], ['shots', []], ['dirty', []]]) Object.defineProperty(S, k, { value: v, writable: true, configurable: true, enumerable: false });
    S.bag ||= {}; S.trips ||= []; S.guests ||= []; S.guestT ??= 40; return S;
  }
  const save = S => JSON.stringify(S, (k, v) => k === 'st' || k === 'to' || k === 'inp' ? undefined : v);
  function load(txt) {
    try {
      const S = JSON.parse(txt);
      if (S?.v === 1 && D.DIFF[S.diff] && S.king) { // 旧版(20日制)の記録: 魔王の力と資金を新しい世界へ引き継ぐ
        const Q = create(S.diff, S.seed); Q.king.lv = S.king.lv | 0 || 1; Q.king.xp = 0; for (const k in S.king.perks) if (D.PERK[k]) Q.king.perks[k] = S.king.perks[k]; Q.pend = S.pend | 0; Q.gold += Math.min(1500, S.gold | 0); Q.core = coreMax(Q); Q.king.hp = Q.king.max = kingStat(Q).hp; say(Q, '以前の魔王の力を受け継いだ'); return Q;
      }
      if (!S || S.v !== 2 || !Array.isArray(S.tiles) || S.tiles.length !== N || S.seen?.length !== N || !D.DIFF[S.diff] || !S.king || !['units', 'foes', 'imps', 'ents', 'lairs', 'wait', 'incoming', 'prisoners'].every(k => Array.isArray(S[k]))) return null;
      init(S); for (const u of S.units) u.st = monStat(S, u); for (const q of S.trips) for (const u of q.team) u.st = monStat(S, u); for (const f of S.foes) f.st = foeStat(S, f); for (const u of [...S.units, ...S.foes]) delete u.ox, delete u.oy; return S;
    } catch { return null; }
  }
  const changed = (S, i) => { S.ver++; S.fields.clear(); if (i != null) S.dirty.push(i); };
  const perk = (S, k) => S.king.perks[k] || 0;
  const emit = (S, t, o) => { if (S.fx.length < 400) S.fx.push({ t, ...o }); };
  const say = (S, m, hot) => { S.log.unshift({ d: S.day, m, hot: hot ? 1 : 0 }); S.log.length = Math.min(S.log.length, 14); emit(S, 'say', { m, hot }); };
  function reveal(S, i, R) { const { x, y } = pos(i); let n = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R + 1 && inb(x + a, y + b)) { const k = at(x + a, y + b); if (!S.seen[k]) { S.seen[k] = 1; S.dirty.push(k); n++; } } return n; }

  // ---------- 派生値 ----------
  const objs = (S, k) => Object.keys(S.objs).filter(i => S.objs[i].k === k && S.seen[i]).map(i => S.objs[i]), count = (S, k) => objs(S, k).length;
  const mine = S => S.units.filter(u => u.side === 'mine' && !u.temp);
  const digCost = (S, i) => D.DIG, isOre = t => t === T.GOLD || t === T.GEM; // 金になる鉱石は、採れた金から費用を払える
  const price = (S, k) => k === 'imp' ? Math.round(D.IMP * (1 + .4 * (S.imps.length - 3))) : D.MON[k] ? Math.round(D.MON[k].cost * (1 + .06 * mine(S).filter(m => m.k === k).length)) : Math.round(D.OBJ[k].cost * (1 + (k === 'nest' ? .15 : .05) * count(S, k)));
  const owned = S => S.lairs.filter(l => l.state === 'owned');
  // 巣を支配した系統は、その巣の種まですぐに、上位種も4Lv早く雇える
  const needLv = (S, k) => { const d = D.MON[k], l = owned(S).find(l => D.MON[l.k].fam === d.fam); return !l ? d.lv : d.rank <= D.MON[l.k].rank ? 1 : d.lv - 4; };
  const unlocked = (S, k) => D.MON[k] ? !D.MON[k].hide && S.king.lv >= needLv(S, k) : S.king.lv >= D.OBJ[k].lv;
  const cap = S => Math.min(60, objs(S, 'nest').reduce((n, o) => n + 1 + 2 * o.lv, 5 + 2 * perk(S, 'cap') + 3 * owned(S).length));
  const away = S => S.trips.flatMap(q => q.team), staff = S => [...mine(S), ...away(S)]; // 探検中の魔物も枠と維持費に数える
  const capUsed = S => staff(S).reduce((n, m) => n + D.MON[m.k].cap, 0);
  const coreMax = S => 500 + 120 * perk(S, 'core');
  const manaMax = S => objs(S, 'altar').reduce((n, o) => n + 20 * o.lv, D.KING.mana + 30 * perk(S, 'mana'));
  const upkeep = S => Math.round(staff(S).reduce((n, m) => n + D.MON[m.k].cost * .07, 0));
  const jail = S => objs(S, 'prison').reduce((n, o) => n + 3 * o.lv, 0);
  const xpNeed = lv => 14 + 12 * lv;
  const tier = S => D.TIER.findLast(t => S.danger >= t[0]);
  const power = S => S.danger * .75 + Math.min(40, S.fame * .15) + Math.min(25, S.day * .5); // 来訪者の強さ
  function pull(S) { // 宝の噂・名声・つながった天然ダンジョンが冒険者を呼ぶ
    let n = Math.min(60, S.fame * .3); for (const o of objs(S, 'chest')) n += D.CHEST.pull[o.lv - 1]; for (const l of S.lairs) if (l.state === 'wild') n += 8; return n;
  }
  const monStat = (S, m) => {
    const b = D.MON[m.k], ld = m.lead ? (b.rank > 1 ? 1.1 : 1.5) : 1, g = (1 + .2 * (m.lv - 1)) * ld, my = m.side === 'mine', gr = my ? (1 + .002 * (m.love || 0)) * (1 + .08 * (m.plus || 0)) : 1; // なつき度と合体の強化
    return { ...b, hp: Math.round(b.hp * g * gr * (my ? 1 + .15 * perk(S, 'mhp') : 1)), atk: b.atk * gr * (1 + .2 * (m.lv - 1)) * (ld > 1.1 ? 1.2 : 1) * (my ? 1 + .12 * perk(S, 'matk') : .8) };
  };
  const kingStat = S => { const b = D.KING, g = 1 + .1 * (S.king.lv - 1), q = 1 + .12 * perk(S, 'kspd'); return { ...b, hp: Math.round(b.hp * g * (1 + .25 * perk(S, 'khp'))), atk: b.atk * g * (1 + .3 * perk(S, 'katk')), spd: b.spd * q, rate: b.rate / q }; };
  const foeStat = (S, f) => { const b = D.HERO[f.k], df = D.DIFF[S.diff], g = 1 + f.lv * .016; return { ...b, hp: Math.round(b.hp * df.hp * g), atk: b.atk * df.atk * (1 + f.lv * .009) * (f.rage ? 1.35 : 1) }; };
  const objPower = o => 1 + .6 * (o.lv - 1);
  const upCost = o => o.k === 'chest' ? [130, 320][o.lv - 1] : Math.round(D.OBJ[o.k].cost * (o.lv + .4));
  const reviveCost = m => Math.round(D.MON[m.k].cost * .25);
  const refund = (S, o) => S.t - (o.born ?? -99) < 12 ? o.paid : Math.floor(o.paid * .7);
  const gateMax = e => 500 + 700 * e.lv;
  const gateUp = e => 80 * e.lv * e.lv;

  // ---------- 経路 ----------
  // prof: m=魔物/魔王  h=侵入者  t=盗賊(罠を避ける)  d=壁を掘ってでも進む
  const entAt = (S, i) => (i / W | 0) === GATE ? S.ents.find(e => Math.abs(e.x - i % W) <= 1) : undefined;
  const sameZone = i => (i / W | 0) <= GATE;
  function field(S, goal, prof, lim = INF) {
    const key = goal + prof + (lim < INF ? lim : ''); let f = S.fields.get(key); if (f) return f;
    if (S.fields.size > 260) S.fields.delete(S.fields.keys().next().value);
    f = new Float32Array(N).fill(INF); f[goal] = 0; const q = [goal], tl = S.tiles, plain = prof === 'm';
    const enter = i => {
      const t = tl[i];
      if (t !== T.FLOOR) return prof === 'd' && t !== T.BED && t !== T.WATER && t !== T.LAVA ? 7 : INF;
      if (plain) return 1;
      const o = S.objs[i]; if (!o) return i < W * (GATE + 1) && entAt(S, i)?.closed ? 10 : 1;
      return o.k === 'door' ? 5 : D.OBJ[o.k].tab === 'trap' && o.k !== 'ward' ? (prof === 't' ? 5 : 2) : 1;
    };
    for (let h = 0; h < q.length; h++) {
      const c = q[h], cx = c % W, w = plain ? 1 : enter(c); if (w >= INF || f[c] >= lim) continue; const v = f[c] + w;
      for (let k = 0; k < 4; k++) {
        const n = k === 0 ? c + W : k === 1 ? (cx < W - 1 ? c + 1 : -1) : k === 2 ? c - W : (cx > 0 ? c - 1 : -1);
        if (n < 0 || n >= N || f[n] <= v) continue; if (enter(n) >= INF) continue; f[n] = v; q.push(n);
      }
    }
    S.fields.set(key, f); return f;
  }
  function next(f, c) { let b = -1, bv = f[c]; const x = c % W, y = c / W | 0; for (const [dx, dy] of N4) if (inb(x + dx, y + dy)) { const n = at(x + dx, y + dy); if (f[n] < bv) { bv = f[n]; b = n; } } return b; }
  function route(S, e = S.ents.at(-1)) { const f = field(S, THR, 'h'); let c = at(e.x, 0); const out = [c]; while (c !== THR && out.length < 900) { c = next(f, c); if (c < 0) break; out.push(c); } return out; }
  const linked = (S, i) => field(S, THR, 'm')[i] < INF;
  function los(S, a, b, doors) {
    const n = Math.ceil(dist(a, b) * 4);
    for (let i = 1; i < n; i++) { const c = at(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n)), t = S.tiles[c]; if ((t !== T.FLOOR && t !== T.WATER && t !== T.LAVA) || (doors && S.objs[c]?.k === 'door')) return false; }
    return true;
  }
  const near = (S, u, list, r, doors) => { let b = null, bd = r; for (const v of list) { if (Math.abs(v.x - u.x) > bd || Math.abs(v.y - u.y) > bd) continue; const d = dist(u, v); if (d <= bd && los(S, u, v, doors)) { bd = d; b = v; } } return b; };

  // ---------- 工事(インプに指示する) ----------
  const DIGGABLE = [T.ROCK, T.GOLD, T.MANA, T.GEM];
  const reserved = i => { const { x, y } = pos(i); return y <= GATE + 1 || (Math.abs(x - D.THRONE[0]) < 2 && Math.abs(y - D.THRONE[1]) < 2); };
  const monAt = (S, i) => S.units.find(m => m.side === 'mine' && !m.temp && m.home === i);
  function jobErr(S, k, i) {
    if (k === 'dig') { if (S.tiles[i] === T.FLOOR) return 'すでに通路になっている'; if (S.seen[i] && !DIGGABLE.includes(S.tiles[i])) return { [T.WATER]: '地下湖は掘れない', [T.LAVA]: '溶岩は掘れない' }[S.tiles[i]] || '硬い岩盤は掘れない'; const y = i / W | 0; if (y < 3 || y >= H - 1 || i % W < 1 || i % W >= W - 1) return 'ここは掘れない'; return null; }
    if (S.tiles[i] !== T.FLOOR || !S.seen[i]) return '埋める通路がない';
    if (reserved(i)) return '入口と玉座の周りは埋められない';
    return S.objs[i] || monAt(S, i) ? '先に置いてある物をどかそう' : null;
  }
  function job(S, k, i, on = true) { if (!on) { delete S.jobs[i]; return null; } const e = jobErr(S, k, i); if (!e) S.jobs[i] = k; return e; }
  function addImp(S) { S.imps.push({ id: S.uid++, k: 'imp', x: D.THRONE[0] + S.imps.length % 3 - 1, y: D.THRONE[1] + 1, job: null, w: 0, cd: 0, face: 1 }); }
  function hireImp(S) { if (S.imps.length >= 12) return 'インプは12体まで'; const e = pay(S, price(S, 'imp')); if (!e) addImp(S); return e; }
  function openCavern(S, i) { // 隠れた空洞に突き当たったら全体を明らかにする
    const q = [i], vis = new Set(q); for (let h = 0; h < q.length && h < 700; h++) { reveal(S, q[h], 2); const { x, y } = pos(q[h]); for (const [a, b] of N4) { const n = at(x + a, y + b); if (inb(x + a, y + b) && S.tiles[n] === T.FLOOR && !vis.has(n)) { vis.add(n); q.push(n); } } }
    let named = false;
    for (const l of S.lairs) if (l.state === 'hidden' && vis.has(at(l.x, l.y))) { l.state = 'wild'; named = true; const e = S.ents.find(e => !e.known && e.x === l.x); if (e) e.known = true; say(S, `天然ダンジョン「${l.name}」を発見した${e ? '。地上への裂け目もある' : ''}`, 1); emit(S, 'found', { x: l.x, y: l.y }); }
    if (!named) say(S, '小さな洞窟を掘り当てた');
  }
  function digDone(S, i, foe) {
    const t = S.tiles[i], { x, y } = pos(i), was = field(S, THR, 'm'); S.tiles[i] = T.FLOOR; delete S.jobs[i]; changed(S, i); if (!foe) S.stats.dug++;
    let g = 0, m = 0; if (!foe) { if (t === T.GOLD) g = 22 + (y / 6 | 0); if (t === T.GEM) g = 85; if (t === T.MANA) m = 14; }
    const c = foe ? 0 : digCost(S, i); S.gold = Math.max(0, S.gold + g - c); S.mana = Math.min(manaMax(S), S.mana + m); emit(S, foe ? 'breach' : 'dig', { x, y, g, m, c });
    if (!S.objs[i]) for (const [a, b] of N4) if (inb(x + a, y + b)) { const n = at(x + a, y + b); if (S.tiles[n] === T.FLOOR && was[n] >= INF && linked(S, n)) openCavern(S, n); }
    reveal(S, i, 4);
  }
  function stepImp(S, u, dt) {
    if (u.job != null && !S.jobs[u.job]) { u.job = null; u.w = 0; }
    if (u.job == null) {
      const c = cell(u); if ((u.cd -= dt) > 0) { if (u.idle != null) walk(S, u, field(S, u.idle, 'm', 6), dt, .8); return; } u.cd = .35;
      if (!linked(S, c)) { u.x = D.THRONE[0]; u.y = D.THRONE[1] + 1; return; }
      let any = false; for (const _ in S.jobs) { any = true; break; }
      if (!any) { if (dist(u, S.imps[0]) > 40 || Math.random() < .12) { const f = localFloor(S.tiles, c, 2); u.idle = pick(f); } if (u.idle != null) walk(S, u, field(S, u.idle, 'm', 6), dt, .8); return; }
      let rich = false; if (S.gold < D.DIG) for (const j in S.jobs) if (isOre(S.tiles[j]) && N4.some(([a, b]) => S.tiles[+j + a + b * W] === T.FLOOR)) { rich = true; break; } // 金欠なら掘れる鉱石を優先
      const taken = new Set(S.imps.map(p => p.job)), q = [c], vis = new Set(q);
      find: for (let h = 0; h < q.length; h++) { const { x, y } = pos(q[h]); for (const [a, b] of N4) { const n = at(x + a, y + b); if (!inb(x + a, y + b) || vis.has(n)) continue; vis.add(n); if (S.jobs[n] && !taken.has(n) && (S.gold >= D.DIG || S.jobs[n] !== 'dig' || isOre(S.tiles[n]) || !rich)) { u.job = n; u.from = q[h]; u.idle = null; break find; } if (S.tiles[n] === T.FLOOR) q.push(n); } }
      if (u.job == null) return;
    }
    const c = cell(u); if (c !== u.from || dist(u, pos(c)) > .3) { if (!walk(S, u, field(S, u.from, 'm'), dt, 3.4)) u.job = null; return; }
    const k = S.jobs[u.job], p = pos(u.job); rest(S, u, dt);
    if (k === 'dig' && S.gold < digCost(S, u.job) && !isOre(S.tiles[u.job])) { if (S.t - (S.last.broke ?? -99) > 25) { S.last.broke = S.t; say(S, `掘る資金が足りない(1マス${D.DIG}G)。金の鉱脈なら掘れる`); } if (S.gold < D.DIG) for (const j in S.jobs) if (isOre(S.tiles[j])) { u.job = null; u.cd = .5; break; } return; } u.w += dt * (1 + .03 * S.king.lv); u.atkT = S.t - (S.t * 3 % 1) * .3; if (Math.abs(p.x - u.x) > .1) u.face = Math.sign(p.x - u.x);
    if (u.w < (k === 'fill' ? 1 : S.tiles[u.job] === T.ROCK ? 1.1 : 2)) return;
    const i = u.job; u.w = 0; u.job = null; u.cd = 0;
    if (k === 'dig') { if (jobErr(S, 'dig', i) || !DIGGABLE.includes(S.tiles[i])) delete S.jobs[i]; else digDone(S, i); return; }
    if (jobErr(S, 'fill', i)) { delete S.jobs[i]; return; }
    if (S.gold < D.FILL || [S.king, ...S.units, ...S.foes, ...S.imps].some(q => !q.down && !q.dead && Math.abs(q.x - p.x) < 1 && Math.abs(q.y - p.y) < 1)) { u.cd = .8; return; }
    S.gold -= D.FILL; S.tiles[i] = T.ROCK; delete S.jobs[i]; changed(S, i); emit(S, 'fill', p);
  }

  // ---------- 建築と魔物の管理 ----------
  const pay = (S, n) => { if (S.gold < n) return 'ゴールドが足りない'; S.gold -= n; return null; };
  function spotErr(S, i) {
    if (S.tiles[i] !== T.FLOOR || !S.seen[i]) return '床の上に置こう';
    if (reserved(i)) return '入口と玉座の周りには置けない';
    if (S.objs[i] || monAt(S, i)) return 'すでに何かある';
    return linked(S, i) ? null : '魔王の間とつながっていない';
  }
  function addUnit(S, k, side, i, o = {}) { const u = { id: S.uid++, k, side, lv: 1, xp: 0, ...pos(i), home: i, cd: 0, face: 1, down: 0, ...o }; u.st = monStat(S, u); u.hp = u.max = u.st.hp; S.units.push(u); return u; }
  function place(S, k, i) {
    if (!unlocked(S, k)) return D.MON[k] ? `魔王Lv${needLv(S, k)}で解放。下位種の進化でも手に入る` : `魔王Lv${D.OBJ[k].lv}で解放`;
    const d = D.MON[k] || D.OBJ[k], c = price(S, k); let e = spotErr(S, i); if (e) return e;
    if (D.MON[k] && capUsed(S) + d.cap > cap(S)) return '魔物枠が足りない。巣穴を増やそう';
    if (e = pay(S, c)) return e;
    if (D.MON[k]) addUnit(S, k, 'mine', i, { paid: c, born: S.t });
    else { S.objs[i] = { k, lv: 1, paid: c, born: S.t, cd: 0 }; if (k === 'door') S.objs[i].hp = D.OBJ.door.hp; if (k === 'chest') S.objs[i].loot = D.CHEST.loot[0]; changed(S); }
    emit(S, 'place', pos(i)); return null;
  }
  function moveMon(S, id, i) { const m = S.units.find(u => u.id === id); if (!m) return 'もういない'; const e = spotErr(S, i); if (e) return e; m.home = i; m.follow = 0; m.tgt = null; emit(S, 'place', pos(i)); return null; }
  function upgrade(S, i) { const o = S.objs[i]; if (!o || o.lv >= 3 || D.OBJ[o.k].tab === 'wild') return 'これ以上強化できない'; const c = upCost(o), e = pay(S, c); if (e) return e; o.lv++; o.paid += c; if (o.k === 'door') o.hp = D.OBJ.door.hp * objPower(o); if (o.k === 'chest') o.loot = D.CHEST.loot[o.lv - 1]; emit(S, 'up', pos(i)); return null; }
  function sellObj(S, i) { const o = S.objs[i]; if (!o || D.OBJ[o.k].tab === 'wild') return '売れない'; if (o.k === 'prison' && S.prisoners.length > jail(S) - 3 * o.lv) return '先に捕虜をどうにかしよう'; const g = refund(S, o); delete S.objs[i]; changed(S); S.gold += g; emit(S, 'gold', { ...pos(i), n: g }); return null; }
  function sellMon(S, id) { const m = S.units.find(u => u.id === id); if (!m || m.side !== 'mine') return 'もういない'; const g = refund(S, { paid: m.paid || 0, born: m.born }); S.units = S.units.filter(u => u !== m); S.gold += g; emit(S, 'gold', { x: m.x, y: m.y, n: g }); return null; }
  // 進化: 育った魔物を同じ系統のひとつ上の種へ
  const evoLv = u => 2 + D.MON[u.k].rank, evoCost = u => Math.round((D.MON[D.MON[u.k].up].cost - D.MON[u.k].cost) * .85);
  function evolve(S, id) {
    const u = S.units.find(q => q.id === id && q.side === 'mine' && !q.temp), k = u && D.MON[u.k].up; if (!k) return 'これ以上は進化しない'; if (u.down) return '蘇生を待とう'; if (u.lv < evoLv(u)) return `Lv${evoLv(u)}になると進化できる`;
    if (capUsed(S) + D.MON[k].cap - D.MON[u.k].cap > cap(S)) return '魔物枠が足りない。巣穴を増やそう'; const c = evoCost(u), e = pay(S, c); if (e) return e;
    const was = D.MON[u.k].name; u.k = k; u.lv = Math.max(1, u.lv - 3); u.xp = 0; u.paid = (u.paid || 0) + c; u.st = monStat(S, u); u.hp = u.max = u.st.hp; S.stats.evolved = (S.stats.evolved || 0) + 1; emit(S, 'evolve', { x: u.x, y: u.y }); say(S, `${was}が${D.MON[k].name}に進化した`); return null;
  }
  // ---------- 魔王城の暮らし: 魔力・志願者・贈り物・合体・探検 ----------
  // 調度は近く(2マス以内)に違う種類があるほど映える。1種ごとに+25%、3種まで
  function charmOf(S, i) { const o = S.objs[i], d = D.OBJ[o.k], p = pos(+i), kinds = new Set(); if (!d.charm) return 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (inb(p.x + x, p.y + y)) { const q = S.objs[at(p.x + x, p.y + y)]; if (q && q.k !== o.k && D.OBJ[q.k].charm) kinds.add(q.k); } return d.charm * objPower(o) * (1 + .25 * Math.min(3, kinds.size)); }
  const charm = S => { let n = 0; for (const i in S.objs) if (D.OBJ[S.objs[i].k].charm && S.seen[i]) n += charmOf(S, i); return Math.round(n); };
  const guestEvery = c => 45 + 150 / (1 + c / 40);
  function invite(S, c, free) { // 志願者をひとり選ぶ。魔力が高いほど格上が来る
    const top = S.king.lv + 1 + c / 30, pool = Object.values(D.KIN).flatMap(f => f.list.map(m => m[0])).filter(k => D.MON[k].lv <= top && D.MON[k].lv >= top - 12); if (!pool.length || S.guests.length >= 3) return null;
    const k = pick(pool), g = { k, lv: 1 + Math.floor(Math.random() * (1 + Math.min(4, c / 40))), fee: free ? 0 : Math.round(D.MON[k].cost * .6), t: 150 }; S.guests.push(g); return g;
  }
  function hire(S, n) {
    const g = S.guests[n]; if (!g) return 'もう帰ってしまった'; if (capUsed(S) + D.MON[g.k].cap > cap(S)) return '魔物枠が足りない。巣穴を増やそう'; const i = freeSpot(S); if (i == null) return '置き場所がない'; const e = pay(S, g.fee); if (e) return e;
    S.guests.splice(n, 1); addUnit(S, g.k, 'mine', i, { lv: g.lv, paid: g.fee, love: 10 }); S.stats.hired = (S.stats.hired || 0) + 1; emit(S, 'place', pos(i)); say(S, `${D.MON[g.k].name}が配下に加わった`); return null;
  }
  const favOf = u => D.FAV[u.k] || D.FAV[D.MON[u.k].kin || D.MON[u.k].fam], fedLeft = (S, u) => u.fedDay === S.day ? 3 - u.fed : 3;
  const own = (S, id) => S.units.find(u => u.id === id && u.side === 'mine' && !u.temp);
  function restat(S, u) { const o = u.max; u.st = monStat(S, u); u.max = u.st.hp; u.hp = Math.min(u.max, u.hp + Math.max(0, u.max - o)); }
  function gift(S, id, k) {
    const u = own(S, id); if (!u) return 'もういない'; if (u.down) return '蘇生を待とう'; if (!fedLeft(S, u)) return '今日はもう満足している'; if (S.bag[k] > 0) S.bag[k]--; else { const e = pay(S, D.GIFT[k].cost); if (e) return e; }
    u.fed = 4 - fedLeft(S, u); u.fedDay = S.day; const f = favOf(u) === k ? 2 : 1; u.love = Math.min(100, (u.love || 0) + 6 * f); gainXp(S, u, 14 * f); restat(S, u); emit(S, 'love', { x: u.x, y: u.y, f }); return null;
  }
  // 合体: 相性のよい系統なら新種に、そうでなければ土台が相手の力を受け継ぐ
  function fusePlan(S, a, b) {
    const A = own(S, a), B = own(S, b); if (!A || !B || A === B) return { err: '相手を選ぼう' }; if (A.down || B.down) return { err: '蘇生を待とう' };
    const da = D.MON[A.k], db = D.MON[B.k], r = D.FUSE.find(q => q[0] === da.fam && q[1] === db.fam || q[1] === da.fam && q[0] === db.fam);
    if (r && da.rank <= 4 && db.rank <= 4 && A.lv >= 4 && B.lv >= 4) { const k = r[2], cost = Math.round(D.MON[k].cost * .5); return { k, cost, lv: Math.max(1, Math.round((A.lv + B.lv) / 2) - 3), err: capUsed(S) - da.cap - db.cap + D.MON[k].cap > cap(S) ? '魔物枠が足りない。巣穴を増やそう' : null }; }
    const hint = r && da.rank <= 4 && db.rank <= 4 ? r[2] : null, cost = Math.round(30 + da.cost * .25);
    return { plus: 1, hint, cost, err: (A.plus || 0) >= 5 ? '受け継ぎは5回まで' : B.lv < 3 ? '相手がLv3になると合体できる' : db.cost < da.cost * .4 ? '相手の格が低すぎる' : null };
  }
  function fuse(S, a, b) {
    const p = fusePlan(S, a, b); if (p.err) return p.err; const e = pay(S, p.cost); if (e) return e; const A = own(S, a), B = own(S, b); S.units = S.units.filter(u => u !== B); A.paid = (A.paid || 0) + Math.round((B.paid || 0) * .5) + p.cost; A.love = Math.max(A.love || 0, B.love || 0); A.tgt = null;
    if (p.k) { A.plus = Math.max(A.plus || 0, B.plus || 0); A.k = p.k; A.lv = p.lv; A.xp = 0; delete A.skin; A.st = monStat(S, A); say(S, `合体により${D.MON[p.k].name}が生まれた`, 1); } else { A.plus = (A.plus || 0) + 1; A.st = monStat(S, A); gainXp(S, A, 12 * B.lv); A.st = monStat(S, A); say(S, `${D.MON[A.k].name}が${D.MON[B.k].name}の力を受け継いだ`); }
    A.hp = A.max = A.st.hp; S.stats.fused = (S.stats.fused || 0) + 1; emit(S, 'fuse', { x: A.x, y: A.y }); return null;
  }
  const might = u => Math.sqrt(u.st.hp * u.st.atk), tripOdds = (k, team) => clamp(team.reduce((n, u) => n + might(u), 0) / D.TRIP[k].need * .8, 0, 1);
  const tripReady = S => mine(S).filter(u => !u.down && !u.tgt && u.hp > u.max * .5);
  function sendTrip(S, k, ids) {
    const d = D.TRIP[k]; if (!d || S.king.lv < d.lv) return `魔王Lv${d?.lv}で行ける`; if (S.trips.some(q => q.k === k)) return 'すでに探検中'; if (S.trips.length >= 3) return '同時に出せるのは3隊まで';
    const team = tripReady(S).filter(u => ids.includes(u.id)); if (!team.length) return '戦っていない魔物を選ぼう'; if (team.length > 5) return '1隊は5体まで';
    S.units = S.units.filter(u => !team.includes(u)); for (const u of team) { u.follow = 0; u.dot = null; } S.trips.push({ k, team, t: d.t, odds: tripOdds(k, team) }); say(S, `${team.length}体が「${d.name}」へ旅立った`); return null;
  }
  function endTrip(S, q) {
    const d = D.TRIP[q.k], ok = Math.random() < q.odds, got = []; S.trips = S.trips.filter(o => o !== q);
    for (const u of q.team) { u.x = THR % W; u.y = (THR / W | 0) - 1; S.units.push(u); if (monAtOther(S, u) || spotErrBut(S, u)) { const f = freeSpot(S); if (f != null) u.home = f; } u.st = monStat(S, u); u.max = u.st.hp; u.hp = ok ? Math.min(u.max, u.hp) : Math.max(1, u.max * .2); gainXp(S, u, ok ? d.xp : d.xp * .3); }
    if (ok) { const g = Math.round(d.gold * rnd(.8, 1.3)); S.gold += g; got.push(g + 'G'); const n = {}; for (let i = 0; i < d.n; i++) { const k = pick(d.items); n[k] = (n[k] || 0) + 1; S.bag[k] = (S.bag[k] || 0) + 1; } for (const k in n) got.push(D.GIFT[k].name + (n[k] > 1 ? '×' + n[k] : '')); if (Math.random() < d.mon) { const v = invite(S, 30, 1); if (v) got.push(`仲間入りを望む${D.MON[v.k].name}`); } S.stats.trips = (S.stats.trips || 0) + 1; }
    say(S, ok ? `「${d.name}」の探検成功。${got.join('、')}` : `「${d.name}」の探検は失敗。傷ついて帰ってきた`, 1); emit(S, ok ? 'gold2' : 'pop', { ...pos(THR), m: '探検失敗' });
  }
  const monAtOther = (S, u) => S.units.some(q => q !== u && q.side === 'mine' && !q.temp && q.home === u.home);
  const spotErrBut = (S, u) => S.tiles[u.home] !== T.FLOOR || !!S.objs[u.home] || !linked(S, u.home);
  function stepCastle(S, dt) {
    for (const q of S.trips.slice()) if ((q.t -= dt) <= 0) endTrip(S, q);
    if (S.guests.length) { for (const g of S.guests) g.t -= dt; S.guests = S.guests.filter(g => g.t > 0); }
    if ((S.guestT -= dt) <= 0) { const c = charm(S); S.guestT = c ? guestEvery(c) * rnd(.8, 1.2) : 10; if (c) { const g = invite(S, c); if (g) { say(S, `城の魔力に惹かれ、${D.MON[g.k].name}が志願してきた。「魔物」の志願者から迎えよう`); emit(S, 'guest', {}); } } }
  }
  function rally(S, on) { for (const u of mine(S)) { u.follow = on ? 1 : 0; u.tgt = null; } }
  // 弱った野生の魔物を従える。主を従えると巣ごと手に入る。
  const tameCost = u => Math.round((14 + 10 * D.MON[u.k].cap + 3 * u.lv + 5 * (D.MON[u.k].rank - 1)) * (u.lead ? 1.5 : 1));
  function tame(S, id) {
    const u = S.units.find(q => q.id === id && q.side === 'wild'); if (!u) return 'もういない'; if (!u.cow) return 'まず弱らせよう(体力35%以下)';
    if (!u.lead && capUsed(S) + D.MON[u.k].cap > cap(S)) return '魔物枠が足りない。巣穴を増やそう'; const c = tameCost(u); if (S.mana < c) return '魔素が足りない'; S.mana -= c;
    const lead = u.lead; join(S, u); emit(S, 'tame', { x: u.x, y: u.y }); say(S, `${D.MON[u.k].name}を隷属させた`);
    if (lead) { const l = S.lairs[u.lair]; for (const w of S.units) if (w.side === 'wild' && w.lair === u.lair) join(S, w); takeLair(S, l); } return null;
  }
  function join(S, u) { u.side = 'mine'; u.cow = 0; u.paid = Math.round(D.MON[u.k].cost * .5); u.lead = 0; u.tgt = null; if (S.objs[u.home] || monAt(S, u.home) !== u) { const f = localFloor(S.tiles, u.home, 5).find(i => !S.objs[i] && !S.units.some(q => q !== u && q.side === 'mine' && q.home === i)); if (f != null) u.home = f; } u.st = monStat(S, u); u.max = u.st.hp; u.hp = Math.max(u.hp, u.max * .5); S.stats.tamed++; }
  function takeLair(S, l) { if (l.state === 'owned') return; l.state = 'owned'; l.t = 60; say(S, `「${l.name}」を支配下に置いた。${D.MON[l.k].name}を雇えるようになり、魔物枠+3`, 1); emit(S, 'level', { x: l.x, y: l.y }); goal(S, 'under', S.lairs.every(q => q.state === 'owned')); }
  function goal(S, k, ok) { if (ok && !S.tut && !S.goals[k]) { S.goals[k] = S.day; say(S, `覇業達成「${D.GOAL[k].name}」`, 1); emit(S, 'goal', { k }); } }
  // 捕虜
  function ransom(S, n) { const p = S.prisoners[n]; if (!p) return 'もういない'; const g = Math.round(D.HERO[p.k].gold * 2.2 * (1 + p.lv * .015)); S.gold += g; S.fame += 2; S.prisoners.splice(n, 1); emit(S, 'gold', { ...pos(THR), n: g }); say(S, `${D.HERO[p.k].name}を身代金${g}Gで解放した`); return null; }
  const corruptCost = S => Math.min(100, 40 + 4 * mine(S).filter(u => u.k === 'fallen').length);
  function corrupt(S, n) { const p = S.prisoners[n]; if (!p) return 'もういない'; const c = corruptCost(S); if (S.mana < c) return `魔素が${c}必要`; if (capUsed(S) + 1 > cap(S)) return '魔物枠が足りない。巣穴を増やそう'; const i = freeSpot(S); if (i == null) return '置き場所がない'; S.mana -= c; S.prisoners.splice(n, 1); addUnit(S, 'fallen', 'mine', i, { skin: p.k, lv: clamp(Math.round(D.HERO[p.k].cost * 1.3 + p.lv / 25), 1, 8), paid: 40 }); emit(S, 'tame', pos(i)); say(S, `${D.HERO[p.k].name}が闇に堕ち、あなたに忠誠を誓った`); return null; }
  const freeSpot = S => localFloor(S.tiles, THR, 8).find(i => !spotErr(S, i));

  // ---------- 入口 ----------
  function setWidth(S, e, w) { if (S.foes.some(f => Math.round(f.y) === GATE && Math.abs(Math.round(f.x) - e.x) === 1)) return '門の下に人がいる'; e.w = w; for (const [k, need] of [[-1, 3], [1, 2]]) S.tiles[at(e.x + k, GATE)] = w >= need ? T.FLOOR : T.WALL; changed(S, at(e.x, GATE)); return null; }
  function setGate(S, e, closed) { e.closed = closed; if (e.hp <= 0 && closed) { e.closed = false; return '門が壊れている。修理が必要'; } changed(S, at(e.x, GATE)); emit(S, 'gate', { x: e.x, y: GATE }); say(S, closed ? '入口を閉ざした' : '入口を開いた'); return null; }
  function fixGate(S, e) { const up = e.hp >= gateMax(e); if (up && e.lv >= 4) return 'これ以上強化できない'; const c = up ? gateUp(e) : Math.ceil((gateMax(e) - Math.max(0, e.hp)) * .06), er = pay(S, c); if (er) return er; if (up) e.lv++; e.hp = gateMax(e); emit(S, 'up', { x: e.x, y: GATE }); return null; }

  // ---------- 来訪者(不定期) ----------
  const lvOf = S => power(S) * rnd(.8, 1.15);
  function roster(S, budget, max, base) {
    const L = power(S), pool = Object.keys(D.HERO).filter(k => { const h = D.HERO[k]; return !h.boss && !h.trade && !h.army && k !== 'thief' && h.lv <= L; }), out = [];
    while (out.length < max && budget > 0) { const wt = pool.map(k => 1 + D.HERO[k].lv * .05 - (k === 'villager' ? L * .03 : 0)).map(v => Math.max(.05, v)); let v = Math.random() * wt.reduce((a, b) => a + b, 0), j = 0; while (j < pool.length - 1 && (v -= wt[j]) > 0) j++; let k = pool[j]; if (k === 'priest' && out.filter(q => q === k).length > 1) k = 'warrior'; out.push(k); budget -= D.HERO[k].cost; }
    return out.length ? out : [base || 'villager'];
  }
  const openEnts = S => S.ents.filter(e => e.known && !e.closed);
  // 隊を入口へ送る。role: loot=宝狙い / core=玉座狙い / trade=商い
  function send(S, name, ks, role, o = {}) {
    const hostile = role === 'core', es = openEnts(S), e = es.length ? pick(es) : hostile ? pick(S.ents.filter(q => q.known)) : null;
    if (!e) { if (S.t - (S.last.shut ?? -99) > 60) { S.last.shut = S.t; say(S, `${name}が来たが、入口が閉じていて引き返した`); } S.fame = Math.max(0, S.fame - .5); return false; }
    const id = S.uid++; S.grps[id] = { n: ks.length, dead: 0, name, role }; for (const k of ks) S.wait.push({ k, g: id, role, e: S.ents.indexOf(e), lv: lvOf(S), t: S.t, ...o });
    emit(S, 'arrive', { x: e.x, y: 0, role }); return true;
  }
  const rates = S => { // 平均間隔(秒)。0 は来ない
    const d = S.danger, A = pull(S), w = Math.max(0, ...openEnts(S).map(e => [.55, .8, 1][e.w - 1]));
    return { stray: d < 50 ? 75 : 0, adv: A >= 6 ? clamp(4200 / (24 + A), 26, 150) / (w || 1) : 0, bounty: d >= 15 ? Math.max(95, 240 - 1.4 * d) : 0, army: d >= 55 ? Math.max(170, 370 - 2 * d) : 0, thief: S.gold >= 700 ? Math.max(110, 260 - S.gold / 40) : 0, trade: d < 35 ? 190 : 0, wander: 270 };
  };
  const FIRE = {
    stray: S => { const n = S.day < 3 ? 1 + (Math.random() * 2 | 0) : 1 + (Math.random() * 3 | 0); if (send(S, '迷い込んだ村人', Array(n).fill('villager'), 'loot')) say(S, '村の若者が迷い込んできた'); },
    adv: S => { const A = pull(S), n = clamp(2 + Math.floor(A / 45 + Math.random() * 1.6), 2, 7); if (send(S, '冒険者', roster(S, n * 2.4, n), 'loot')) say(S, A > 90 ? '豪華な宝の噂に、冒険者の一団が押し寄せた' : '宝の噂を聞いた冒険者がやって来た'); },
    bounty: S => { S.incoming.push({ name: '討伐隊', t: 15, ks: roster(S, 5 + S.danger * .16, 9, 'warrior'), role: 'core' }); say(S, '犠牲者の仇を討つため、討伐隊が向かっている', 1); },
    army: S => { const n = clamp(6 + S.danger / 9 | 0, 6, 18), ks = Array(n).fill('soldier'); if (S.danger > 70) ks.push('mage', 'priest', 'sapper'); if (S.danger > 85) ks.push('knight', 'knight', 'priest'); S.incoming.push({ name: '王国軍', t: 30, ks, role: 'core' }); say(S, `王国軍 ${ks.length}名が進軍を開始した`, 1); emit(S, 'boss', { name: '王国軍 進軍' }); },
    thief: S => { if (send(S, '盗賊団', Array(clamp(1 + S.gold / 900 | 0, 1, 5)).fill('thief'), 'loot')) say(S, '貯めこんだ財を狙い、盗賊が忍び込んだ', 1); },
    trade: S => { if (send(S, '旅の商人', ['merchant'], 'trade')) say(S, '旅の商人が訪れた。玉座まで無事に着けば商いができる'); },
    wander: S => { // はぐれ魔物: 迷宮のどこかに現れる
      const f = field(S, THR, 'm'), c = []; for (let i = W * 4; i < N; i++) if (f[i] < INF && f[i] > 7 && !S.objs[i] && !monAt(S, i)) c.push(i); if (!c.length || S.units.filter(u => u.side === 'wild' && u.lair == null).length > 14) return;
      const L = power(S), k = breed(pick(L < 15 ? ['slime', 'goblin', 'wolf'] : L < 40 ? ['goblin', 'bat', 'skeleton', 'wolf', 'spider'] : ['orc', 'warlock', 'skeleton', 'bat', 'spider', 'minotaur']), L / 10), u = addUnit(S, k, 'wild', pick(c), { lv: 1 + Math.round(L / 20) }); say(S, `はぐれ${D.MON[k].name}が迷宮に住み着いた`); emit(S, 'rise', { x: u.x, y: u.y }); },
  };
  function stepArrivals(S, dt) {
    if (!S.tut) stepRumors(S, dt); stepEntry(S, dt);
  }
  function stepRumors(S, dt) {
    const R = rates(S);
    for (const k in R) if (R[k] && (S.clock[k] -= dt / R[k]) <= 0) { S.clock[k] = rnd(.6, 1.4); FIRE[k](S); }
    for (const [d, k] of D.BOSS) if (S.danger >= d && !S.bosses.includes(k) && S.t > (S.last.boss ?? -999) + 3.5 * D.DAY) { S.last.boss = S.t; S.bosses.push(k); S.incoming.push({ name: D.HERO[k].name, t: 25, ks: [k, ...roster(S, 4 + d * .06, 5, 'warrior')], role: 'core', boss: 1 }); say(S, `${D.HERO[k].name}があなたの討伐に名乗りを上げた`, 1); }
    // 勇者を倒した後も、人類の敵には英雄が挑み続ける
    if (S.goals.conquer && S.danger >= 60 && (S.clock.hero = (S.clock.hero ?? 1) - dt / 420) <= 0) { S.clock.hero = 1; S.incoming.push({ name: '新たな英雄', t: 25, ks: [pick(['captain', 'sage', 'slayer', 'brave']), ...roster(S, 14, 7)], role: 'core', boss: 1, lv: 100 + S.day }); say(S, '新たな英雄が立ち上がった', 1); }
    for (const q of S.incoming) if ((q.t -= dt) <= 0) { q.done = 1; send(S, q.name, q.ks, q.role, q.lv ? { lv: q.lv } : {}); say(S, `${q.name}が入口に到着した`, 1); }
    if (S.incoming.some(q => q.done)) S.incoming = S.incoming.filter(q => !q.done);
  }
  function stepEntry(S, dt) { // 入口の幅が、一度に入れる人数と速さを決める
    for (let n = 0; n < S.ents.length; n++) {
      const e = S.ents[n]; if ((e.cd -= dt) > 0) continue; const j = S.wait.findIndex(q => q.e === n); if (j < 0) continue;
      const q = S.wait[j], inside = S.foes.filter(f => f.e === n).length;
      if (q.role !== 'core' && (e.closed || S.t - q.t > 50)) { S.wait.splice(j, 1); S.grps[q.g].n--; continue; }
      if (inside >= (e.closed ? 8 : e.w * 7)) { S.wait.push(S.wait.splice(j, 1)[0]); e.cd = .5; continue; }
      S.wait.splice(j, 1); e.cd = 1.5 / e.w; const f = { hero: 1, id: S.uid++, k: q.k, g: q.g, role: q.role, e: n, lv: D.HERO[q.k].boss ? Math.max(0, q.lv - 60) : q.lv, x: e.x + rnd(-1, 1), y: rnd(0, .2), cd: .3, stun: 0, slow: 0, loot: 0, busy: 0, pat: rnd(55, 100), face: 1 };
      f.st = foeStat(S, f); f.hp = f.max = f.st.hp; S.foes.push(f); if (f.st.boss) emit(S, 'boss', { name: f.st.name + ' 出現' });
    }
  }

  // ---------- 移動とダメージ ----------
  // 全員がマス目に縛られず動く。体は半径 BODY の円で、壁には滑り、速度はなめらかに変わる。
  // 経路はマス単位の距離場から先のマス列を取り出し、まっすぐ見通せるいちばん遠い点へ向かう。
  const BODY = .27, hide = (u, k, v) => Object.defineProperty(u, k, { value: v, writable: true, configurable: true, enumerable: false });
  function solid(S, x, y, foe) {
    if (!inb(x, y)) return true; const i = at(x, y); if (S.tiles[i] !== T.FLOOR) return true;
    return foe && (S.objs[i]?.k === 'door' || (y === GATE && !!entAt(S, i)?.closed && entAt(S, i).hp > 0));
  }
  function push(S, x, y, foe, r = BODY) { // 円を壁の外へ押し出す。いま居るマスは壁と見なさない(門や扉が閉じても抜け出せる)
    const cx = Math.round(x), cy = Math.round(y);
    for (let k = 0; k < 2; k++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      if ((!a && !b) || !solid(S, cx + a, cy + b, foe)) continue;
      const qx = clamp(x, cx + a - .5, cx + a + .5), qy = clamp(y, cy + b - .5, cy + b + .5), dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy); if (d >= r) continue;
      if (d > 1e-6) { x = qx + dx / d * r; y = qy + dy / d * r; } else { x -= a * r; y -= b * r; }
    }
    return [x, y];
  }
  function glide(S, u, vx, vy, dt) { // 望む速度へなめらかに近づけ、壁に沿って動かす
    const foe = !!u.hero, q = 1 - Math.exp(-(u.king ? 16 : 11) * dt), v = u.v || hide(u, 'v', { x: 0, y: 0 }).v; v.x += (vx - v.x) * q; v.y += (vy - v.y) * q;
    if (!vx && !vy && Math.hypot(v.x, v.y) < .04) { v.x = v.y = 0; return 0; }
    const ox = u.x, oy = u.y, cx = Math.round(ox), cy = Math.round(oy), [x, y] = push(S, ox + v.x * dt, oy + v.y * dt, foe), nx = Math.round(x), ny = Math.round(y);
    if ((nx !== cx || ny !== cy) && (solid(S, nx, ny, foe) || (nx !== cx && ny !== cy && solid(S, nx, cy, foe) && solid(S, cx, ny, foe)))) { v.x = v.y = 0; return 0; }
    u.x = x; u.y = y; const d = Math.hypot(x - ox, y - oy); if (d > .25 * dt) u.mv = S.t; if (Math.abs(v.x) > .35) u.face = Math.sign(v.x); return d;
  }
  function apart(S, u, max) { // 仲間と重ならないよう軽く離れる
    let x = 0, y = 0; if (u.k === 'imp') return [0, 0];
    for (const w of u.hero ? S.foes : S.units) { if (w === u || w.down || w.gone || w.side !== u.side) continue; const dx = u.x - w.x, dy = u.y - w.y; if (dx > .5 || dx < -.5 || dy > .5 || dy < -.5) continue; const d = Math.hypot(dx, dy); if (d >= .5) continue; if (d < .01) { const a = u.id * 2.4; x += Math.cos(a); y += Math.sin(a); } else { const p = (.5 - d) / .5 / d; x += dx * p; y += dy * p; } }
    const d = Math.hypot(x, y), k = d > 1 ? max / d : max; return [x * k, y * k];
  }
  const rest = (S, u, dt) => { const [x, y] = apart(S, u, .7); glide(S, u, x, y, dt); }; // その場で構える
  function clear(S, u, x, y, foe) { // 体の幅ごとまっすぐ通れるか
    const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), n = Math.ceil(d / .22), r = BODY - .03, me = cell(u);
    for (let i = 1; i <= n; i++) {
      const px = u.x + dx * i / n, py = u.y + dy * i / n, c = at(Math.round(px), Math.round(py)); if (foe && c !== me && S.objs[c] && D.OBJ[S.objs[c].k].tab === 'trap') return false;
      for (const [a, b] of [[r, r], [r, -r], [-r, r], [-r, -r]]) { const qx = Math.round(px + a), qy = Math.round(py + b); if (at(qx, qy) !== me && solid(S, qx, qy, foe)) return false; }
    }
    return true;
  }
  function next8(S, f, c, foe) { // 開けた場所では斜めの歩みも選ぶ
    const x = c % W, y = c / W | 0; let b = next(f, c), bv = b < 0 ? f[c] : f[b]; if (b < 0) return b;
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (!inb(x + dx, y + dy)) continue; const n = at(x + dx, y + dy); if (f[n] < bv && f[at(x + dx, y)] < f[c] && f[at(x, y + dy)] < f[c] && !solid(S, x + dx, y, foe) && !solid(S, x, y + dy, foe) && !solid(S, x + dx, y + dy, foe)) { bv = f[n]; b = n; } }
    return b;
  }
  function walk(S, u, f, dt, spd, gate) { // f の示す先へ進む。たどり着けなければ false
    const foe = !!u.hero, c = cell(u), home = pos(c); let tx = home.x, ty = home.y, end = false;
    if (f[c] >= INF) { rest(S, u, dt); return false; }
    if (f[c] === 0) end = true;
    else {
      const n = next(f, c); if (n < 0) { rest(S, u, dt); return false; }
      if (gate && solid(S, n % W, n / W | 0, true)) { const [ax, ay] = apart(S, u, .7); glide(S, u, (home.x - u.x) * 2 + ax, (home.y - u.y) * 2 + ay, dt); if (Math.abs(n % W - u.x) > .1) u.face = Math.sign(n % W - u.x); gate(n); return true; }
      let g = u.nav; if (!g || g.f !== f || g.ver !== S.ver || S.t > g.t || Math.hypot(g.x - u.x, g.y - u.y) < .3) {
        let w = next8(S, f, c, foe), p = pos(w), e = f[w] === 0; for (let k = 0, q = w; k < 8 && f[q] > 0; k++) { q = next8(S, f, q, foe); if (q < 0 || solid(S, q % W, q / W | 0, foe)) break; const r = pos(q); if (!clear(S, u, r.x, r.y, foe)) break; p = r; e = f[q] === 0; }
        if (u.v && S.t < (u.stuck || 0)) { p = Math.hypot(home.x - u.x, home.y - u.y) > .08 ? home : pos(n); e = false; }
        g = hide(u, 'nav', { f, ver: S.ver, t: S.t + .2, x: p.x, y: p.y, e, off: g?.off || 0 }).nav;
      }
      tx = g.x; ty = g.y; end = g.e;
    }
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy); if (end && d < .07) { rest(S, u, dt); return true; }
    const s = end ? Math.min(spd, d * 9) : spd, [ax, ay] = apart(S, u, Math.min(s, spd) * .4), m = glide(S, u, d > 1e-6 ? dx / d * s + ax : ax, d > 1e-6 ? dy / d * s + ay : ay, dt);
    if (u.nav && !end) { if (m < spd * dt * .2) { if ((u.nav.off += dt) > .5) { u.nav.off = 0; u.nav.t = 0; hide(u, 'stuck', S.t + .6); } } else u.nav.off = 0; } // 角に引っかかったらマスの中央へ戻る
    return true;
  }
  function hurt(S, u, raw, src, pierce) {
    if (u.hp <= 0) return; const def = u.king ? D.KING.def : u.st.def, n = Math.max(raw * .25, raw - (pierce ? 0 : def)), my = src?.king || src?.side === 'mine' || (pierce === 2 && u.dot?.my);
    if (u.side === 'wild' && my && !u.temp && u.hp - n < u.max * .35 && !u.doom) { u.hp = Math.max(1, Math.min(u.hp, u.max * .3)); if (!u.cow) { u.cow = 16; u.tgt = null; emit(S, 'cow', { x: u.x, y: u.y }); if (!S.stats.cowed) { S.stats.cowed = 1; say(S, '魔物が弱った。タップして「隷属」させよう', 1); } } u.hit = S.t; return; }
    u.hp -= n; u.hit = S.t; if (u.busy) u.busy = 0; if (n >= 1) emit(S, 'dmg', { x: u.x, y: u.y, n: Math.round(n), foe: !!u.hero || u.side === 'wild' });
    if (src?.king && perk(S, 'leech')) src.hp = Math.min(src.max, src.hp + n * .12 * perk(S, 'leech'));
    if (src?.st?.leech) src.hp = Math.min(src.max, src.hp + n * src.st.leech);
    if (u.hero && u.k === 'brave' && !u.rage && u.hp > 0 && u.hp < u.max / 2) { u.rage = 1; u.hp += u.max * .2; u.st = foeStat(S, u); emit(S, 'rage', { x: u.x, y: u.y }); }
    if (u.hp > 0) { if (src?.side && pierce !== 2 && !u.king) afflict(S, u, src); return; }
    if (u.hero) return fall(S, u, src);
    if (u.king) { u.hp = 0; u.dead = 15; u.dest = null; u.inp = null; emit(S, 'kingdown', { x: u.x, y: u.y }); return; }
    if (u.st.revive && !u.temp && !u.risen) { u.risen = 1; u.hp = u.max * u.st.revive; u.dot = null; u.rise = 1.2; emit(S, 'rise', { x: u.x, y: u.y }); return; }
    emit(S, 'mondown', { x: u.x, y: u.y }); u.dot = null; const sp = u.st.split; if (sp && !u.temp) for (let n = 0; n < sp.n; n++) spawn(S, u, sp.k, 14, n);
    if (u.side === 'mine' && !u.temp) { u.down = 40; u.tgt = null; u.risen = 0; return; }
    u.gone = 1; if (u.side === 'wild' && my && !u.temp) { const g = Math.round(D.MON[u.k].cost * .3); S.gold += g; emit(S, 'gold', { x: u.x, y: u.y, n: g }); kingXp(S, 3 + u.lv * 2); }
    if (u.lead) { const l = S.lairs[u.lair]; if (my) takeLair(S, l); else if (l.state === 'wild') say(S, `「${l.name}」の主が侵入者に討たれた`); }
  }
  function afflict(S, v, src) { // 魔物の攻撃に付く毒・炎・氷・糸など
    const t = src.st, b = v.st.boss ? .4 : 1; if (t.dot && !(v.dot && v.dot.d > t.dot[0] * (1 + .1 * (src.lv - 1)))) v.dot = { d: t.dot[0] * (1 + .1 * (src.lv - 1)), t: t.dot[1], n: v.dot?.n ?? .5, my: src.side === 'mine' ? 1 : 0 };
    if (t.slow && !v.st.trade) v.slow = Math.max(v.slow || 0, t.slow * b); if (t.stun && Math.random() < t.stun[0] * b) stun(S, v, t.stun[1] * b);
  }
  function ache(S, v, dt) { const d = v.dot; if (!d || v.gone || v.hp <= 0) return; d.t -= dt; if ((d.n -= dt) <= 0) { d.n = .5; hurt(S, v, d.d * .5, null, 2); } if (v.dot && d.t <= 0) v.dot = null; }
  function spawn(S, u, k, t, n) { const q = addUnit(S, k, u.side, cell(u), { temp: t, by: u.id, lv: Math.max(1, u.lv - 1), cd: n * .15 }); q.x = u.x; q.y = u.y; q.follow = u.follow; q.home = u.home; }
  function powers(S, u, dt) { // 指揮官や術者の特技
    const t = u.st; if (t.regen) u.hp = Math.min(u.max, u.hp + u.max * t.regen * dt);
    if (t.heal && (u.hcd = (u.hcd || 0) - dt) <= 0) { const w = S.units.filter(q => q.side === u.side && !q.down && !q.cow && q.hp > 0 && q.hp < q.max * .9 && dist(q, u) <= t.heal.r); if (u.side === 'mine' && !S.king.dead && S.king.hp < S.king.max * .9 && dist(S.king, u) <= t.heal.r) w.push(S.king); u.hcd = w.length ? t.heal.cd : .5; if (w.length) u.atkT = S.t; for (const q of w) { const n = t.heal.n * (1 + .15 * (u.lv - 1)); q.hp = Math.min(q.max, q.hp + n); emit(S, 'heal', { x: q.x, y: q.y, n: Math.round(n) }); } }
    if (t.call && !u.temp) { u.scd = Math.max(0, (u.scd ?? 2) - dt); if (u.tgt && !u.scd && S.units.length < 150) { u.scd = t.call.cd; const n = t.call.n - S.units.filter(q => q.by === u.id && !q.gone).length; for (let i = 0; i < n; i++) spawn(S, u, t.call.k, t.call.t, i); if (n > 0) emit(S, 'call', { x: u.x, y: u.y }); } }
  }
  const auraOf = (S, u) => { let b = 0; for (const q of S.units) if (q.st.aura && q.side === u.side && !q.down && !q.cow && q.hp > 0 && q.st.aura.atk > b && dist(q, u) <= q.st.aura.r) b = q.st.aura.atk; return b; };
  function kingXp(S, n) { const k = S.king; k.xp += n; while (k.xp >= xpNeed(k.lv)) { k.xp -= xpNeed(k.lv); k.lv++; S.pend++; k.hp = Math.min(k.hp + 40, kingStat(S).hp); emit(S, 'level', { x: k.x, y: k.y, king: 1 }); } }
  function fall(S, u, src) { // 侵入者が倒れた
    const h = D.HERO[u.k], g = Math.round(h.gold * (1 + u.lv * .008) * (1 + .2 * perk(S, 'gold'))) + u.loot, G = S.grps[u.g], byWild = src?.side === 'wild';
    u.gone = 1; if (G) G.dead++; const cagey = S.policy === 'capture' && !byWild && !h.boss && S.prisoners.length < jail(S);
    S.gold += byWild ? u.loot : g; kingXp(S, byWild ? h.xp * .4 : h.xp); if (src?.side === 'mine') gainXp(S, src, h.xp);
    if (!byWild) for (const q of S.units) if (q !== src && q.side === 'mine' && !q.down && !q.cow && dist(q, u) < 4) gainXp(S, q, h.xp * .5); // 近くで戦った仲間にも経験が入る
    const heat = Math.min(7, h.xp * .17) * (h.trade ? 4 : u.role === 'core' ? .35 : 1) * (1 - S.danger / 170);
    if (cagey) { S.prisoners.push({ k: u.k, lv: u.lv }); S.stats.captured++; S.danger += heat * .4; emit(S, 'jail', { x: u.x, y: u.y, g }); }
    else { S.stats.kills++; S.danger += heat; S.fame += .2; if (count(S, 'grave') && ++S.corpses >= 5) { S.corpses = 0; const i = +Object.keys(S.objs).find(i => S.objs[i].k === 'grave'), f = localFloor(S.tiles, i, 4).find(q => !spotErr(S, q)); if (f != null && capUsed(S) < cap(S)) { addUnit(S, 'skeleton', 'mine', f, { paid: 30 }); emit(S, 'rise', pos(f)); say(S, '墓地から骸骨兵が起き上がった'); } } emit(S, 'kill', { x: u.x, y: u.y, g: byWild ? u.loot : g, boss: h.boss, k: u.k }); }
    S.danger = Math.min(120, S.danger);
    if (h.boss) { S.stats.bosses++; if (u.k === 'brave') goal(S, 'conquer', true); }
    if (G && G.n >= 3 && G.dead / G.n >= .6 && !G.rout) { G.rout = 1; let any = 0; for (const f of S.foes) if (f.g === u.g && !f.gone && !f.st.boss) { panic(S, f); any = 1; } if (any) say(S, `${G.name}は総崩れとなり、撤退を始めた`); }
  }
  function gainXp(S, u, xp) { if (u.temp) return; u.xp += xp; while (u.lv < 12 && u.xp >= 12 * u.lv) { u.xp -= 12 * u.lv; u.lv++; const o = u.max; u.st = monStat(S, u); u.max = u.st.hp; u.hp += u.max - o; emit(S, 'mlevel', { x: u.x, y: u.y }); } }
  // 逃走: 術者のいる隊や一部の者は転移石でその場から消える
  const warded = (S, u) => { for (const i in S.objs) if (S.objs[i].k === 'ward' && dist(u, pos(+i)) <= D.OBJ.ward.r + S.objs[i].lv - 1) return true; return false; };
  function panic(S, u) {
    if (u.flee || u.st.trade || u.gone) return; u.flee = 1; u.busy = 0;
    const caster = /mage|priest|sage/.test(u.k), pal = S.foes.some(f => f.g === u.g && !f.gone && /mage|priest|sage/.test(f.k)), p = u.k === 'villager' ? 0 : caster ? .75 : pal ? .5 : u.st.boss ? .6 : .22;
    if (Math.random() < p) { if (warded(S, u)) emit(S, 'pop', { x: u.x, y: u.y, m: '転移封じ' }); else { u.tele = 2.3; emit(S, 'pop', { x: u.x, y: u.y, m: '転移詠唱' }); } }
    if (S.policy === 'spare') { const g = Math.round(D.HERO[u.k].gold * .6); S.gold += g; kingXp(S, D.HERO[u.k].xp * .5); emit(S, 'gold', { x: u.x, y: u.y, n: g }); }
  }
  function leave(S, u, how) { u.gone = 1; if (u.st.trade) return; S.stats.escaped++; S.fame += u.loot ? 3 : u.k === 'villager' ? .5 : 1; if (u.flee && u.role === 'core') S.danger += .3; if (u.loot) { S.stats.stolen += u.loot; emit(S, 'stolen', { n: u.loot }); say(S, `${u.st.name}が${u.loot}Gの宝を持ち帰った。噂が広まる`); } emit(S, how, { x: u.x, y: u.y }); }

  // ---------- 1ステップ ----------
  function step(S, dt) {
    if (S.over) return; S.t += dt; const day = 1 + Math.floor(S.t / D.DAY); if (day > S.day) dawn(S, day);
    S.mana = Math.min(manaMax(S), S.mana + (D.KING.regen + .35 * objs(S, 'altar').reduce((n, o) => n + o.lv, 0) + .12 * S.prisoners.length) * (1 + .25 * perk(S, 'mana')) * dt);
    const open = openEnts(S).length; S.danger = Math.max(Math.min(25, S.day * .4), S.danger - (open ? 5.5 : 9) * dt / D.DAY); S.fame *= 1 - .03 * dt / D.DAY;
    for (const k in S.cds) S.cds[k] = Math.max(0, S.cds[k] - dt);
    stepArrivals(S, dt); if (!S.tut) stepCastle(S, dt); for (const u of S.imps) stepImp(S, u, dt); stepObjs(S, dt); stepLairs(S, dt); stepKing(S, dt);
    const sides = { foes: S.foes.filter(f => !f.gone && f.hp > 0), mine: S.units.filter(u => u.side === 'mine' && !u.down && u.hp > 0 && !u.rise), wild: S.units.filter(u => u.side === 'wild' && u.hp > 0 && !u.rise) }; if (!S.king.dead) sides.mine.push(S.king);
    for (const u of S.units) if (u.dot) ache(S, u, dt); for (const u of S.foes) if (u.dot) ache(S, u, dt);
    for (const u of S.units.slice()) stepMon(S, u, dt, sides);
    for (const f of S.foes) if (!f.gone && f.hp > 0) { stepFoe(S, f, dt, sides); if (S.over) return; }
    if (S.shots.length) { for (const s of S.shots) { const d = dist(s, s.v), m = 9 * dt; if (d > m) { s.x += (s.v.x - s.x) / d * m; s.y += (s.v.y - s.y) / d * m; continue; } s.done = 1; emit(S, 'boom', { x: s.v.x, y: s.v.y, r: s.aoe }); if (s.aoe) { for (const w of s.foes) if (dist(w, s.v) <= s.aoe) hurt(S, w, s.atk, s.src); } else hurt(S, s.v, s.atk, s.src); } S.shots = S.shots.filter(s => !s.done); }
    if (S.foes.some(f => f.gone)) { S.foes = S.foes.filter(f => !f.gone); for (const g in S.grps) if (!S.foes.some(f => f.g == g) && !S.wait.some(q => q.g == g)) delete S.grps[g]; }
    if (S.units.some(u => u.gone)) S.units = S.units.filter(u => !u.gone);
    goal(S, 'famed', S.fame >= 300); goal(S, 'rich', S.gold >= 10000); if (S.tut) stepTut(S);
  }
  function dawn(S, day) {
    S.day = day; const u = upkeep(S), inc = 30; S.gold += inc; S.unpaid = S.gold < u; S.gold = Math.max(0, S.gold - u); S.core = Math.min(coreMax(S), S.core + coreMax(S) * .1);
    if (S.unpaid) say(S, '魔物の糧が払えない。士気が落ちている', 1); emit(S, 'dawn', { day, inc, u });
  }
  function stepObjs(S, dt) {
    const pw = 1 + .18 * perk(S, 'trap');
    for (const i in S.objs) {
      const o = S.objs[i], d = D.OBJ[o.k]; if (d.tab === 'wild' || !S.seen[i]) continue; const p = pos(+i); o.cd = Math.max(0, (o.cd || 0) - dt);
      if (o.k === 'spring') { for (const u of S.units) if (u.side === 'mine' && !u.down && u.hp < u.max && dist(u, p) <= 3) u.hp = Math.min(u.max, u.hp + (5 + u.max * .012) * objPower(o) * dt); const k = S.king; if (!k.dead && dist(k, p) <= 3) k.hp = Math.min(k.max, k.hp + (5 + k.max * .012) * dt); continue; }
      if (o.k === 'chest') { if (!o.loot && !o.cd) { const c = Math.round(D.CHEST.loot[o.lv - 1] * .6); if (S.gold >= c) { S.gold -= c; o.loot = D.CHEST.loot[o.lv - 1]; } else o.cd = 5; } continue; }
      if (o.k === 'door') { const m = d.hp * objPower(o); if (o.hp < m && S.t - (o.hot ?? -99) > 15) o.hp = Math.min(m, o.hp + m * .05 * dt); continue; }
      if (o.off) { if ((o.off -= dt) <= 0) o.off = 0; continue; }
      if (!d.dmg || o.cd > 0) continue; const on = S.foes.filter(h => h.hp > 0 && !h.gone && !h.st.trade && cell(h) === +i); if (!on.length) continue;
      const th = on.find(h => h.k === 'thief' && !(h.seen ||= {})[i]); if (th) { th.seen[i] = 1; if (Math.random() < .35) { o.off = 45; emit(S, 'pop', { ...p, m: '罠解除' }); continue; } }
      const n = d.dmg * objPower(o) * pw; if (o.k === 'swamp') { for (const h of on) { h.slow = .3; hurt(S, h, n * dt, null, true); } continue; }
      o.cd = d.cd; o.hot = S.t; emit(S, 'trap', { ...p, k: o.k, r: d.aoe });
      for (const h of o.k === 'flame' ? S.foes.filter(h => !h.st.trade && !h.gone && dist(h, p) <= d.aoe) : on) { hurt(S, h, n, null, true); if (d.stun) stun(S, h, (h.st.boss ? .5 : 1) * (d.stun + .4 * (o.lv - 1))); }
    }
  }
  const stun = (S, h, t) => { h.stun = Math.max(h.stun || 0, t); if (h.tele) { h.tele = 0; emit(S, 'pop', { x: h.x, y: h.y, m: '転移失敗' }); } };
  function stepLairs(S, dt) {
    for (const l of S.lairs) {
      if (l.state === 'hidden') continue; l.t += dt;
      if (l.state === 'wild' && l.t > 55) { l.t = 0; const w = S.units.filter(u => u.side === 'wild' && u.lair === l.id); if (w.length < l.n) { const lead = !w.some(u => u.lead); addUnit(S, lead ? D.LAIR[l.id].boss : breed(l.k, l.id), 'wild', at(l.x, l.y), { lv: l.lv + (lead ? 2 : 0), lair: l.id, lead: lead ? 1 : 0 }); } }
      if (l.state === 'owned' && l.t > 130 + 60 * D.MON[l.k].cap) { l.t = 0; const nk = breed(l.k, l.id), f = localFloor(S.tiles, at(l.x, l.y), 5).find(i => !spotErr(S, i)); if (f != null && capUsed(S) + D.MON[nk].cap <= cap(S)) { addUnit(S, nk, 'mine', f, { paid: 10, lv: 1 + (l.lv > 3 ? 1 : 0) }); say(S, `「${l.name}」で${D.MON[nk].name}が生まれた`); } }
    }
  }
  function touch(S, u) { const i = cell(u), o = S.objs[i]; if (o?.k !== 'cache') return; delete S.objs[i]; S.gold += o.gold; S.mana = Math.min(manaMax(S), S.mana + o.mana); emit(S, 'gold', { x: u.x, y: u.y, n: o.gold }); say(S, `秘宝を手に入れた。${o.gold}Gと魔素${o.mana}`); }
  const fair = (S, v) => !v.st?.trade && !(S.policy === 'spare' && v.flee); // 襲ってよい侵入者か
  function stepKing(S, dt) {
    const k = S.king, st = kingStat(S); k.cd -= dt; if (k.max !== st.hp) { k.hp += Math.max(0, st.hp - k.max); k.max = st.hp; }
    if (k.dead) { k.dead -= dt; if (k.dead <= 0) { k.dead = 0; k.hp = k.max; k.x = D.THRONE[0]; k.y = D.THRONE[1] - 1; emit(S, 'rise', { x: k.x, y: k.y }); } return; }
    const p = k.inp, go = p ? Math.min(1, Math.hypot(p.x, p.y)) : 0; if (k.ax == null) { k.ax = 0; k.ay = -1; }
    if (go > .05) { // スティックやキーで自由に動く。通路の入口では角に引っかからないよう中央へ寄せる
      k.dest = null; const m = Math.hypot(p.x, p.y), ux = p.x / m, uy = p.y / m, x = Math.round(k.x), y = Math.round(k.y); let vx = ux * go * st.spd, vy = uy * go * st.spd; k.ax = ux; k.ay = uy;
      if (Math.abs(ux) > .8 && !solid(S, x + Math.sign(ux), y) && Math.abs(k.y - y) > .5 - BODY && solid(S, x + Math.sign(ux), y + Math.sign(k.y - y))) vy += Math.sign(y - k.y) * st.spd * .6 * go;
      if (Math.abs(uy) > .8 && !solid(S, x, y + Math.sign(uy)) && Math.abs(k.x - x) > .5 - BODY && solid(S, x + Math.sign(k.x - x), y + Math.sign(uy))) vx += Math.sign(x - k.x) * st.spd * .6 * go;
      glide(S, k, vx, vy, dt); touch(S, k);
    } else if (k.dest != null) {
      if (!walk(S, k, field(S, k.dest, 'm'), dt, st.spd) || (cell(k) === k.dest && dist(k, pos(k.dest)) < .1)) k.dest = null; const m = Math.hypot(k.v?.x || 0, k.v?.y || 0); if (m > .5) { k.ax = k.v.x / m; k.ay = k.v.y / m; } touch(S, k);
    } else glide(S, k, 0, 0, dt);
    if (S.t - (k.hit ?? -9) > 3) k.hp = Math.min(k.max, k.hp + k.max * .03 * dt);
    // 通常攻撃はボタンを押したときだけ。向いている方向の扇形をなぎ払う(自動照準はしない)
    if (k.cd > 0 || !(p?.atk || p?.tap)) return; p.tap = 0; k.cd = st.rate; k.atkT = S.t; if (Math.abs(k.ax) > .2) k.face = Math.sign(k.ax); let first = null;
    const list = S.foes.filter(h => h.hp > 0 && !h.gone && fair(S, h)).concat(S.units.filter(u => u.side === 'wild' && u.hp > 0 && !u.rise && (!u.cow || u.doom))).map(h => [h, dist(h, k)])
      .filter(([h, d]) => d <= st.range && (d < .45 || ((h.x - k.x) * k.ax + (h.y - k.y) * k.ay) / d >= st.arc) && los(S, k, h)).sort((a, b) => a[1] - b[1]);
    emit(S, 'swing', { x: k.x, y: k.y, a: Math.atan2(k.ay, k.ax), r: st.range, w: Math.acos(st.arc), hit: list.length });
    for (const [h] of list) { hurt(S, h, st.atk * (first ? .6 : 1), k); first = h; }
  }
  function strike(S, u, v, atk, foes) { if (Math.abs(v.x - u.x) > .05) u.face = Math.sign(v.x - u.x); u.atkT = S.t; if (u.st.range > 2) S.shots.push({ x: u.x, y: u.y, v, atk, src: u, aoe: u.st.aoe || 0, k: u.k, shot: u.st.shot, foes }); else { emit(S, 'slash', { x: v.x, y: v.y }); if (u.st.aoe) { for (const w of foes) if (dist(w, v) <= u.st.aoe) hurt(S, w, atk, u); } else hurt(S, v, atk, u); } }
  function stepMon(S, u, dt, sides) {
    if (u.gone) return; u.cd -= dt;
    if (u.down) { u.down -= dt; if (u.down <= 0) { const c = reviveCost(u); if (S.gold < c) { u.down = 6; return; } S.gold -= c; u.down = 0; u.hp = u.max; u.x = D.THRONE[0]; u.y = D.THRONE[1] + 1; emit(S, 'rise', { x: u.x, y: u.y }); } return; }
    if (u.rise) { u.rise = Math.max(0, u.rise - dt); return; } if (u.hp <= 0) return;
    if (u.temp && (u.temp -= dt) <= 0) { u.gone = 1; emit(S, 'mondown', { x: u.x, y: u.y }); return; }
    if (u.cow) { if ((u.cow -= dt) <= 0) { u.cow = 0; u.hp = Math.max(u.hp, u.max * .6); } return; }
    const wild = u.side === 'wild'; if (wild && !S.seen[u.home]) return; if (u.stun > 0) { u.stun -= dt; return; } if (u.slow > 0) u.slow -= dt; const spd = u.st.spd * (u.slow > 0 ? .5 : 1); powers(S, u, dt);
    if (!(u.think > S.t) || (u.tgt && (u.tgt.hp <= 0 || u.tgt.gone || u.tgt.dead || u.tgt.cow))) { // 索敵は間引く
      u.think = S.t + .2 + Math.random() * .1; const ag = u.st.ag + (u.follow ? 2 : 0);
      const c = wild ? sides.mine.concat(sides.foes) : sides.foes.filter(f => fair(S, f)).concat(sides.wild.filter(w => (!w.cow || w.doom) && (u.follow || w.lair == null || dist(w, u) < 2)));
      setT(u, near(S, u, c, u.st.range)); if (!u.tgt) { let bd = ag + .5; const me = cell(u), hf = field(S, u.home, 'm', 14); let best = null; for (const f of c) { if (Math.abs(f.x - u.x) > ag || Math.abs(f.y - u.y) > ag) continue; const i = cell(f), d = field(S, i, 'm', 12)[me]; if (d <= bd && (u.follow || hf[i] <= u.st.ag + 3)) { bd = d; best = f; } } setT(u, best); }
    }
    const v = u.tgt;
    if (v && v.hp > 0) {
      if (dist(u, v) <= u.st.range && los(S, u, v)) { if (u.cd <= 0) { u.cd = u.st.rate; let atk = u.st.atk * (!wild && S.unpaid ? .7 : 1) * (1 + auraOf(S, u)); if (!wild) for (const i in S.objs) if (S.objs[i].k === 'banner' && dist(u, pos(+i)) <= 3) { atk *= 1.1 + .15 * S.objs[i].lv; break; } strike(S, u, v, atk, wild ? sides.mine.concat(sides.foes) : v.hero ? sides.foes.filter(f => fair(S, f)) : sides.wild.filter(w => !w.cow)); } rest(S, u, dt); return; }
      if (!walk(S, u, field(S, cell(v), 'm', 12), dt, spd)) setT(u, null); return;
    }
    if (!wild) touch(S, u);
    if (u.follow && !S.king.dead) { const d = dist(u, S.king) - 1.3 - u.id % 3 * .5; if (d > (u.near ? .5 : 0)) { u.near = 0; walk(S, u, field(S, cell(S.king), 'm'), dt, spd * 1.5); } else { u.near = 1; rest(S, u, dt); } return; }
    const at0 = cell(u) === u.home; if (!at0 || dist(u, pos(u.home)) > .12) walk(S, u, field(S, u.home, 'm'), dt, spd * (wild ? 1 : 1.3)); else glide(S, u, 0, 0, dt); if (at0) u.hp = Math.min(u.max, u.hp + u.max * .02 * dt);
  }
  const setT = (u, v) => Object.defineProperty(u, 'tgt', { value: v, writable: true, configurable: true, enumerable: false }); // 参照は保存しない
  function stepFoe(S, h, dt, sides) {
    h.cd -= dt; if (h.stun > 0) { h.stun -= dt; return; } h.slow = Math.max(0, h.slow - dt);
    const c = cell(h), st = h.st, home = at(S.ents[h.e].x, 0), inside = !sameZone(c); if (inside && !st.trade) S.mana = Math.min(manaMax(S), S.mana + .16 * (1 + h.lv * .01) * dt); // 人間の滞在が魔素を生む
    if (h.tele) { if ((h.tele -= dt) <= 0) leave(S, h, 'tele'); return; }
    const limit = S.policy === 'spare' ? .5 : st.boss ? .16 : st.army ? .25 : .32; if (!h.flee && !st.trade && h.k !== 'brave' && h.hp < h.max * limit) { panic(S, h); if (h.tele) return; }
    if (inside && (h.pat -= dt) <= 0 && h.role === 'loot') h.out = 1;
    if (h.k === 'priest' && !h.flee && h.cd <= 0 && (h.heals ??= 10) > 0) { const w = sides.foes.filter(q => q.hp < q.max * .85 && dist(q, h) <= 3 && !q.gone && q.hp > 0).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) { h.heals--; const n = 14 + h.lv * .4; w.hp = Math.min(w.max, w.hp + n); h.cd = st.rate; h.atkT = S.t; emit(S, 'heal', { x: w.x, y: w.y, n: Math.round(n) }); return; } }
    const prof = h.k === 'thief' ? 't' : h.k === 'sapper' ? 'd' : 'h'; let goalI = null, run = h.flee || h.out || h.loot;
    if (run) { goalI = home; if (c < W && Math.abs(h.x - S.ents[h.e].x) <= 1) return leave(S, h, 'exit'); }
    else if (st.trade) { goalI = at(D.THRONE[0], D.THRONE[1] - 2); if (field(S, goalI, 'h')[c] >= INF) { h.out = 1; return; } if (c === goalI) { rest(S, h, dt); if ((h.busy += dt) > 3) { const g = Math.round(50 + S.day * 5 + S.fame * .5 + S.stats.dug * .05); S.gold += g; S.fame += 3; h.out = 1; h.busy = 0; emit(S, 'gold', { x: h.x, y: h.y, n: g }); say(S, `商いが成立し、${g}Gを得た`); } return; } }
    else {
      const foes = sides.mine.concat(sides.wild.filter(w => !w.cow)), v = h.k === 'thief' ? near(S, h, foes, .8, true) : near(S, h, foes, st.range, true); if (v) { if (h.cd <= 0) { h.cd = st.rate; strike(S, h, v, st.atk, foes); } rest(S, h, dt); return; }
      if (h.role === 'core') {
        const th = pos(THR); goalI = THR;
        if (dist(h, th) <= Math.max(1.2, st.range * .8) && los(S, h, th, true)) { rest(S, h, dt); if (h.cd <= 0) { h.cd = st.rate; h.atkT = S.t; S.core -= st.atk; emit(S, 'core', { ...th, n: Math.round(st.atk) }); if (S.t - (S.last.core ?? -99) > 20) { S.last.core = S.t; say(S, '魔王核が攻撃されている', 1); } if (S.core <= 0 && S.tut) { S.core = coreMax(S); for (const f of S.foes) f.flee = f.out = 1; say(S, '危ないところだった。練習なので魔王核は元に戻る', 1); } if (S.core <= 0) { S.core = 0; S.over = true; emit(S, 'over', {}); } } return; }
      } else {
        let bd = INF; for (const i in S.objs) { const o = S.objs[i]; if (((o.k === 'chest' && o.loot > 0) || o.k === 'cache') && S.seen[i]) { const d = field(S, +i, prof === 'd' ? 'h' : prof)[c]; if (d < bd) { bd = d; goalI = +i; } } }
        if (goalI != null && c === goalI) { rest(S, h, dt); if ((h.busy += dt) > 1.3) { const o = S.objs[c]; h.loot = o.k === 'chest' ? o.loot : o.gold; h.busy = 0; if (o.k === 'chest') { o.loot = 0; o.cd = 25; } else delete S.objs[c]; emit(S, 'steal', { x: h.x, y: h.y, n: h.loot }); } return; }
        if (goalI == null) { if (h.aim == null || c === h.aim || field(S, h.aim, 'h')[c] >= INF) { const f = field(S, c, 'h', 26), o = []; for (let i = W * 3; i < N; i++) if (f[i] < INF && f[i] > 3) o.push(i); if (!o.length) { h.out = 1; return; } h.aim = pick(o); } goalI = h.aim; }
      }
    }
    let f = field(S, goalI, run && prof === 'd' ? 'h' : prof), sp = st.spd * (h.slow > 0 ? D.OBJ.swamp.slow : 1) * (h.flee ? 1.15 : 1);
    if (f[c] >= INF) f = field(S, goalI, 'd'); // 道がなければ掘ってでも進む
    walk(S, h, f, dt, sp, n => {
      const o = S.objs[n], e = n < W * (GATE + 1) ? entAt(S, n) : null;
      if (S.tiles[n] !== T.FLOOR) { h.dig = (h.dig || 0) + dt; h.atkT = S.t - (S.t * 3 % 1) * .3; if (h.dig > (h.k === 'sapper' ? 1.5 : 4)) { h.dig = 0; if (S.t - (S.last.breach ?? -99) > 25) { S.last.breach = S.t; say(S, '侵入者が岩壁を掘り抜いている', 1); } digDone(S, n, true); } return false; }
      if (e?.closed && e.hp > 0) { if (h.cd <= 0) { h.cd = st.rate; h.atkT = S.t; e.hp -= st.atk; emit(S, 'knock', pos(n)); if (S.t - (S.last.siege ?? -99) > 20) { S.last.siege = S.t; say(S, run ? '閉じ込められた侵入者が門を叩いている' : '入口の門が攻撃されている', 1); } if (e.hp <= 0) { e.hp = 0; e.closed = false; changed(S, n); say(S, '入口の門が破られた', 1); emit(S, 'break', pos(n)); } } return false; }
      if (o?.k === 'door') { if (h.cd <= 0) { h.cd = st.rate; h.atkT = S.t; o.hp -= st.atk; o.hot = S.t; emit(S, 'knock', pos(n)); if (o.hp <= 0) { delete S.objs[n]; changed(S); emit(S, 'break', pos(n)); } } return false; }
      return true;
    });
  }

  // ---------- チュートリアル ----------
  // 自然な来訪は止め、手順ごとに必要な客と資金を用意する。失敗で行き詰まることはない。
  const perks = S => Object.values(S.king.perks).reduce((a, b) => a + b, 0), placed = (S, f) => Object.values(S.objs).some(o => o.paid && f(o));
  const TUT = {
    move: { ok: S => dist(S.king, { x: D.THRONE[0], y: D.THRONE[1] - 1 }) > 2.5 },
    dig: { ok: S => S.stats.dug >= 5 },
    trap: { ok: S => placed(S, o => D.OBJ[o.k].tab === 'trap') },
    hire: { ok: S => mine(S).length > 0 },
    guest: { go: S => visit(S, '村人', ['villager', 'villager']), ok: gone },
    fire: { go: S => { S.tut.base = S.stats.fire || 0; visit(S, '戦士', ['warrior', 'warrior'], 'core'); }, ok: S => (S.stats.fire || 0) > S.tut.base },
    power: { go: S => { S.pend = Math.max(1, S.pend); S.king.lv = Math.max(2, S.king.lv); S.tut.base = perks(S); }, ok: S => perks(S) > S.tut.base },
    chest: { ok: S => placed(S, o => o.k === 'chest') },
    party: { go: S => visit(S, '冒険者', ['warrior', 'archer', 'villager']), ok: gone },
    gate: { ok: S => S.ents.at(-1).closed || S.ents.at(-1).w < 3 },
    lair: { ok: S => S.lairs[0].state !== 'hidden' },
    tame: { ok: S => S.stats.tamed > 0 || S.lairs[0].state === 'owned' },
    policy: { ok: S => S.policy !== 'kill' },
  };
  function visit(S, name, ks, role = 'loot') { const e = S.ents.at(-1); if (e.closed) { e.closed = false; changed(S, at(e.x, GATE)); } send(S, name, ks, role, { lv: 0 }); }
  function gone(S) { return S.t - S.tut.t > 3 && !S.foes.length && !S.wait.length; }
  function stepTut(S) {
    const q = S.tut, s = D.TUT[q.n]; if (!s) return; if (s.gold && S.gold < s.gold) S.gold = s.gold; if (s.mana && S.mana < s.mana) S.mana = s.mana;
    if (!TUT[s.id].ok(S)) return; q.n++; q.t = S.t; const n = D.TUT[q.n]; if (n) { TUT[n.id].go?.(S); emit(S, 'tut', {}); } else emit(S, 'tutdone', {});
  }

  // ---------- 魔王の操作 ----------
  function order(S, i) { const k = S.king; if (k.dead || S.tiles[i] !== T.FLOOR || !S.seen[i]) return false; const f = field(S, i, 'm'), c = cell(k); if (f[c] >= INF) return false; k.dest = i; return true; }
  // 直接操作。x,y は移動の向きと強さ、atk は攻撃ボタンを押しているか
  const input = S => S.king.inp || (S.king.inp = { x: 0, y: 0, atk: 0, tap: 0 });
  function drive(S, x, y) { const p = input(S); p.x = x; p.y = y; }
  function attack(S, on, ax, ay) { if (S.king.dead) return; const p = input(S); if (on && !p.atk) p.tap = 1; p.atk = on ? 1 : 0; if (ax || ay) { const d = Math.hypot(ax, ay); S.king.ax = ax / d; S.king.ay = ay / d; } }
  function cast(S, k, x, y) {
    const d = D.SPELL[k]; if (S.king.dead && k !== 'eye') return '魔王は復活を待っている'; if (S.cds[k] > 0) return 'まだ唱えられない'; if (S.mana < d.mana) return '魔素が足りない'; if (!d.aim) { x = S.king.x; y = S.king.y; }
    const p = { x, y }, i = at(clamp(Math.round(x), 0, W - 1), clamp(Math.round(y), 0, H - 1)), pw = 1 + .3 * perk(S, 'spell');
    if (k === 'summon' && (S.tiles[i] !== T.FLOOR || !S.seen[i] || !linked(S, i))) return '迷宮の床の上に召喚しよう'; if (k !== 'eye' && !S.seen[i]) return '霧の中には届かない';
    S.mana -= d.mana; S.cds[k] = d.cd; S.king.atkT = S.t; const hit = S.foes.filter(h => !h.gone && h.hp > 0 && !h.st.trade && dist(h, p) <= d.r), wl = S.units.filter(u => u.side === 'wild' && !u.cow && S.seen[u.home] && dist(u, p) <= d.r);
    if (k === 'fire') for (const h of [...hit, ...wl]) hurt(S, h, (38 + S.king.lv * 7) * pw, S.king, true);
    if (k === 'fear') for (const h of hit) stun(S, h, h.st.boss ? 1.5 : 3);
    if (k === 'heal') for (const u of [S.king, ...S.units]) if ((u.king ? !u.dead : u.side === 'mine' && !u.down) && dist(u, p) <= d.r) u.hp = Math.min(u.max, u.hp + u.max * .45 * pw);
    if (k === 'eye') { reveal(S, i, d.r); const l = S.lairs.find(l => l.state === 'hidden' && Math.hypot(l.x - x, l.y - y) <= d.r); if (l) { l.spied = 1; say(S, `魔眼が「${l.name}」を捉えた。道をつなげば踏み込める`); } }
    if (k === 'summon') for (let n = 0; n < 3; n++) addUnit(S, 'skeleton', 'mine', i, { lv: Math.min(12, 1 + S.king.lv / 2 | 0), temp: 18, cd: n * .2 }).x += (n - 1) * .2;
    S.stats.cast = (S.stats.cast || 0) + 1; if (k === 'fire') S.stats.fire = (S.stats.fire || 0) + 1; emit(S, 'cast', { k, x, y, r: d.r }); return null;
  }
  function perkChoices(S) { const r = rng(S.seed + (S.king.lv - S.pend) * 104729), p = Object.keys(D.PERK), out = []; while (out.length < 3) out.push(p.splice(r() * p.length | 0, 1)[0]); return out; }
  function choosePerk(S, k) { if (!S.pend || !perkChoices(S).includes(k)) return; S.king.perks[k] = perk(S, k) + 1; S.pend--; if (k === 'core') S.core += 120; for (const u of S.units) if (u.side === 'mine') { const o = u.max; u.st = monStat(S, u); u.max = u.st.hp; if (!u.down) u.hp += Math.max(0, u.max - o); } }
  const doom = (S, id) => { const u = S.units.find(q => q.id === id && q.side === 'wild'); if (!u?.cow) return 'まず弱らせよう'; u.doom = 1; hurt(S, u, 1e6, S.king, true); S.units = S.units.filter(q => !q.gone); return null; };

  return { T, W, H, N, THR, GATE, INF, at, inb, pos, cell, dist, rng, create, load, save, perk, count, price, unlocked, charm, charmOf, invite, hire, gift, favOf, fedLeft, fuse, fusePlan, might, tripOdds, tripReady, sendTrip, needLv, evolve, evoLv, evoCost, owned, cap, capUsed, coreMax, manaMax, upkeep, jail, xpNeed, tier, power, pull, rates, monStat, kingStat, objPower, upCost, reviveCost, refund, gateMax, gateUp, tameCost,
    field, route, linked, reserved, monAt, mine, entAt, spotErr, jobErr, job, hireImp, place, moveMon, upgrade, sellObj, sellMon, rally, tame, doom, ransom, corrupt, corruptCost, setWidth, setGate, fixGate, send, step, order, drive, attack, digCost, solid, BODY, cast, perkChoices, choosePerk };
})();
if (typeof module !== 'undefined') module.exports = Sim;
