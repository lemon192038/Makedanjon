// ゲームロジック本体。DOM・描画に依存しない(node でテストできる)。
// 状態 S のうち S.run だけが戦闘中の一時データで、保存対象外。
const Sim = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const { W, H } = D, INF = 1e6, N4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const T = { ROCK: 0, FLOOR: 1, BED: 2, GOLD: 3, MANA: 4 };
  const at = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const ENT = at(...D.ENTRANCE), THR = at(...D.THRONE);
  const cell = u => at(Math.round(u.x), Math.round(u.y));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- 生成・保存 ----------
  function create(diff = 'normal', seed = Math.random() * 1e9 | 0) {
    const r = rng(seed), tiles = Array(W * H).fill(T.ROCK);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = r();
      tiles[at(x, y)] = !x || !y || x === W - 1 || y === H - 1 ? T.BED : v < .055 ? T.GOLD : v < .075 ? T.MANA : v < .1 ? T.BED : T.ROCK;
    }
    const carve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles[at(x, y)] = T.FLOOR; };
    carve(3, 0, 3, 5); carve(3, 5, 12, 5); carve(11, 5, 13, 8); carve(12, 8, 12, 10); carve(12, 10, 20, 10); carve(20, 10, 20, 13); carve(18, 13, 22, 15);
    const S = { v: 1, seed, diff, day: 1, phase: 'build', gold: D.DIFF[diff].gold, tiles, objs: {}, mons: [], uid: 1,
      core: 500, king: { lv: 1, xp: 0, perks: {} }, pend: 0, endless: false, stats: { kills: 0, bosses: 0, stolen: 0 }, report: null };
    return init(S);
  }
  function init(S) {
    Object.defineProperty(S, 'run', { value: null, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(S, 'fx', { value: [], writable: true, configurable: true, enumerable: false });
    Object.defineProperty(S, 'fields', { value: new Map(), writable: true, configurable: true, enumerable: false });
    Object.defineProperty(S, 'ver', { value: 1, writable: true, configurable: true, enumerable: false });
    return S;
  }
  const save = S => JSON.stringify(S);
  function load(txt) {
    try {
      const S = JSON.parse(txt);
      if (!S || S.v !== 1 || !Array.isArray(S.tiles) || S.tiles.length !== W * H || !D.DIFF[S.diff] || !S.king || !Array.isArray(S.mons)) return null;
      return init(S);
    } catch { return null; }
  }
  const changed = S => { S.ver++; S.fields.clear(); };
  const perk = (S, k) => S.king.perks[k] || 0;
  const emit = (S, t, o) => { if (S.fx.length < 400) S.fx.push({ t, ...o }); };

  // ---------- 派生値 ----------
  const count = (S, k) => Object.values(S.objs).reduce((n, o) => n + (o.k === k), 0);
  const price = (S, k) => D.MON[k] ? Math.round(D.MON[k].cost * (1 + .08 * S.mons.filter(m => m.k === k).length))
    : Math.round(D.OBJ[k].cost * (1 + .07 * count(S, k)));
  const cap = S => Object.values(S.objs).reduce((n, o) => n + (o.k === 'nest' ? 1 + 2 * o.lv : 0), 4 + 2 * perk(S, 'cap'));
  const capUsed = S => S.mons.reduce((n, m) => n + D.MON[m.k].cap, 0);
  const coreMax = S => 500 + 120 * perk(S, 'core');
  const manaMax = S => Object.values(S.objs).reduce((n, o) => n + (o.k === 'altar' ? 15 * o.lv : 0), D.KING.mana + 20 * perk(S, 'mana'));
  const manaRegen = S => (D.KING.regen + .35 * count(S, 'altar')) * (1 + .2 * perk(S, 'mana'));
  const income = S => 45 + 6 * S.day + Object.values(S.objs).reduce((n, o) => n + (o.k === 'chest' ? 8 + 14 * o.lv : 0), 0);
  const xpNeed = lv => 18 + 16 * lv;
  const monStat = (S, m) => {
    const b = D.MON[m.k], g = 1 + .2 * (m.lv - 1);
    return { ...b, hp: Math.round(b.hp * g * (1 + .15 * perk(S, 'mhp'))), atk: b.atk * g * (1 + .12 * perk(S, 'matk')) };
  };
  const kingStat = S => {
    const b = D.KING, g = 1 + .1 * (S.king.lv - 1), q = 1 + .12 * perk(S, 'kspd');
    return { ...b, hp: Math.round(b.hp * g * (1 + .25 * perk(S, 'khp'))), atk: b.atk * g * (1 + .3 * perk(S, 'katk')), spd: b.spd * q, rate: b.rate / q };
  };
  const objPower = (S, o) => 1 + .6 * (o.lv - 1);
  const upCost = o => Math.round(D.OBJ[o.k].cost * (o.lv + .4));
  const reviveCost = m => Math.round(D.MON[m.k].cost * .25);

  // ---------- 経路 ----------
  // prof: m=魔物/魔王  h=侵入者  t=盗賊(罠を避ける)  d=坑夫(岩を掘る)
  function field(S, goal, prof) {
    const key = goal + prof; let f = S.fields.get(key); if (f) return f;
    f = new Float32Array(W * H).fill(INF); f[goal] = 0;
    const q = [goal];
    const enter = i => {
      const t = S.tiles[i], o = S.objs[i];
      if (t !== T.FLOOR) return prof === 'd' && t !== T.BED ? 4 : INF;
      if (prof === 'm' || !o) return 1;
      return o.k === 'door' ? 5 : D.OBJ[o.k].tab === 'trap' ? (prof === 't' ? 5 : 2) : 1;
    };
    for (let h = 0; h < q.length; h++) {
      const c = q[h], cx = c % W, cy = c / W | 0, w = enter(c); if (w >= INF) continue;
      for (const [dx, dy] of N4) {
        if (!inb(cx + dx, cy + dy)) continue;
        const n = at(cx + dx, cy + dy);
        if (enter(n) < INF && f[c] + w < f[n]) { f[n] = f[c] + w; q.push(n); }
      }
    }
    S.fields.set(key, f); return f;
  }
  function next(f, c) {
    let b = -1, bv = f[c]; const x = c % W, y = c / W | 0;
    for (const [dx, dy] of N4) if (inb(x + dx, y + dy)) { const n = at(x + dx, y + dy); if (f[n] < bv) { bv = f[n]; b = n; } }
    return b;
  }
  function route(S) {
    const f = field(S, THR, 'h'), out = [ENT]; let c = ENT;
    while (c !== THR && out.length < W * H) { c = next(f, c); if (c < 0) break; out.push(c); }
    return out;
  }
  function los(S, a, b, doors) {
    const n = Math.ceil(dist(a, b) * 4);
    for (let i = 1; i < n; i++) {
      const c = at(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n));
      if (S.tiles[c] !== T.FLOOR || (doors && S.objs[c]?.k === 'door')) return false;
    }
    return true;
  }

  // ---------- 建築 ----------
  // 失敗時は理由の文字列、成功時は null を返す。
  const reserved = i => { const x = i % W, y = i / W | 0; return i === ENT || i === ENT + W || (Math.abs(x - D.THRONE[0]) < 2 && Math.abs(y - D.THRONE[1]) < 2); };
  const monAt = (S, i) => S.mons.find(m => m.home === i);
  const pay = (S, n) => { if (S.gold < n) return 'ゴールドが足りない'; S.gold -= n; return null; };
  const dirty = S => S.phase !== 'build' ? '準備中しかできない' : null;
  function dig(S, i) {
    if (dirty(S)) return dirty(S);
    const t = S.tiles[i]; if (t === T.FLOOR) return 'すでに掘られている';
    if (t === T.BED) return '硬い岩盤は掘れない';
    const x = i % W, y = i / W | 0;
    if (!N4.some(([a, b]) => inb(x + a, y + b) && S.tiles[at(x + a, y + b)] === T.FLOOR)) return '通路の隣から掘ろう';
    const e = pay(S, D.DIG); if (e) return e;
    S.tiles[i] = T.FLOOR; changed(S);
    let gain = 0;
    if (t === T.GOLD) gain = 30; if (t === T.MANA) gain = 60;
    S.gold += gain; emit(S, 'dig', { x, y, gain });
    return null;
  }
  function fill(S, i) {
    if (dirty(S)) return dirty(S);
    if (S.tiles[i] !== T.FLOOR) return '埋める通路がない';
    if (reserved(i)) return '入口と玉座の周りは埋められない';
    if (S.objs[i] || monAt(S, i)) return '先に置いてある物をどかそう';
    if (S.gold < D.FILL) return 'ゴールドが足りない';
    // すべての床が玉座とつながったままであること(孤立した部屋を作らない)
    S.tiles[i] = T.ROCK; changed(S);
    const f = field(S, THR, 'm');
    if (S.tiles.some((t, k) => t === T.FLOOR && f[k] >= INF)) { S.tiles[i] = T.FLOOR; changed(S); return '通路がふさがってしまう'; }
    S.gold -= D.FILL; emit(S, 'fill', { x: i % W, y: i / W | 0 });
    return null;
  }
  function spotErr(S, i) {
    if (S.tiles[i] !== T.FLOOR) return '床の上に置こう';
    if (reserved(i)) return '入口と玉座の周りには置けない';
    if (S.objs[i] || monAt(S, i)) return 'すでに何かある';
    return null;
  }
  function place(S, k, i) {
    let e = dirty(S) || spotErr(S, i); if (e) return e;
    const d = D.MON[k] || D.OBJ[k]; if (S.day < d.day) return `${d.day}日目に解放`;
    if (D.MON[k] && capUsed(S) + d.cap > cap(S)) return '魔物枠が足りない。巣穴を増やそう';
    const c = price(S, k); if (e = pay(S, c)) return e;
    if (D.MON[k]) S.mons.push({ id: S.uid++, k, lv: 1, xp: 0, home: i, paid: c, down: false });
    else { S.objs[i] = { k, lv: 1, paid: c }; changed(S); }
    emit(S, 'place', { x: i % W, y: i / W | 0 });
    return null;
  }
  function moveMon(S, id, i) {
    const e = dirty(S) || spotErr(S, i); if (e) return e;
    S.mons.find(m => m.id === id).home = i; emit(S, 'place', { x: i % W, y: i / W | 0 }); return null;
  }
  function upgrade(S, i) {
    const o = S.objs[i]; if (dirty(S)) return dirty(S);
    if (!o || o.lv >= 3) return 'これ以上強化できない';
    const c = upCost(o), e = pay(S, c); if (e) return e;
    o.lv++; o.paid += c; emit(S, 'up', { x: i % W, y: i / W | 0 }); return null;
  }
  function sell(S, i) {
    if (dirty(S)) return dirty(S);
    const m = monAt(S, i), o = S.objs[i]; if (!m && !o) return '売る物がない';
    if (o?.k === 'nest' && capUsed(S) > cap(S) - 1 - 2 * o.lv) return '魔物枠が足りなくなる';
    const g = Math.floor((m || o).paid * (m?.down ? .4 : .7));
    if (m) S.mons = S.mons.filter(q => q !== m); else { delete S.objs[i]; changed(S); }
    S.gold += g; emit(S, 'gold', { x: i % W, y: i / W | 0, n: g }); return null;
  }
  function revive(S, id) {
    const m = S.mons.find(q => q.id === id); if (dirty(S)) return dirty(S);
    if (!m?.down) return '倒れていない';
    const e = pay(S, reviveCost(m)); if (e) return e;
    m.down = false; emit(S, 'up', { x: m.home % W, y: m.home / W | 0 }); return null;
  }

  // ---------- ウェーブ ----------
  function wave(S, day = S.day) {
    const r = rng(S.seed + day * 7919), out = [], pool = Object.keys(D.HERO).filter(k => !D.HERO[k].boss && D.HERO[k].day <= day);
    let b = 3.4 + day * 2.1 + Math.max(0, day - 10) * 1.1;
    const boss = D.BOSS[day] || (day > 20 && day % 5 === 0 ? ['captain', 'sage', 'slayer', 'brave'][(day / 5 | 0) % 4] : null);
    if (boss) b *= .65;
    while (b >= 1) {
      // 新しい種類ほど出やすくする
      const ok = pool.filter(k => D.HERO[k].cost <= b + .4 && !(k === 'priest' && out.filter(q => q === k).length >= 1 + day / 8)), wt = ok.map(k => 1 + D.HERO[k].day * .35 - (k === 'villager' ? day * .05 : 0));
      let v = r() * wt.reduce((a, c) => a + Math.max(.1, c), 0), j = 0;
      while (j < ok.length - 1 && (v -= Math.max(.1, wt[j])) > 0) j++;
      out.push(ok[j]); b -= D.HERO[ok[j]].cost;
    }
    // その種類が初登場する日は必ず1人は出す
    const fresh = pool.find(k => D.HERO[k].day === day); if (fresh && !out.includes(fresh)) out[0] = fresh;
    if (boss) out.splice(Math.ceil(out.length / 2), 0, boss);
    return out;
  }
  function start(S) {
    if (S.phase !== 'build') return;
    const ks = kingStat(S);
    S.phase = 'battle';
    S.run = { t: 0, queue: wave(S), next: .6, heroes: [], shots: [], mana: manaMax(S), cds: {}, objs: {},
      king: { king: true, x: D.THRONE[0], y: D.THRONE[1] - 1, hp: ks.hp, max: ks.hp, cd: 0, dest: null, dead: 0, face: 1 },
      mons: S.mons.filter(m => !m.down).map(m => spawnMon(S, m)), rep: { kills: 0, bounty: 0, stolen: 0, xp: 0 } };
    for (const i in S.objs) S.run.objs[i] = { cd: 0, off: false, hp: S.objs[i].k === 'door' ? D.OBJ.door.hp * objPower(S, S.objs[i]) : 0, loot: 40 * S.objs[i].lv };
    emit(S, 'start', {});
  }
  function spawnMon(S, m) {
    const st = monStat(S, m);
    return { m, k: m.k, st, x: m.home % W, y: m.home / W | 0, home: m.home, hp: st.hp, max: st.hp, cd: Math.random() * .4, life: 1, face: 1 };
  }
  function spawnHero(S, k) {
    const b = D.HERO[k], df = D.DIFF[S.diff], late = Math.max(0, S.day - 20);
    // ボスの基礎値は登場日に合わせてあるので、再登場(エンドレス)のときだけ伸ばす
    const g = b.boss ? 1 + late * .12 : 1 + .065 * (S.day - 1) + late * .08;
    const hp = Math.round(b.hp * df.hp * g);
    S.run.heroes.push({ hero: true, id: S.uid++, k, st: { ...b, atk: b.atk * df.atk * (1 + (g - 1) * .6) }, x: D.ENTRANCE[0], y: D.ENTRANCE[1], hp, max: hp, cd: .3, stun: 0, slow: 0, loot: 0, busy: 0, face: 1, ox: Math.random() * .4 - .2, oy: Math.random() * .3 - .15 });
    emit(S, b.boss ? 'boss' : 'spawn', { k });
  }

  function walk(S, u, f, dt, spd, gate) {
    let left = spd * dt;
    for (let g = 0; g < 8 && left > 1e-6; g++) {
      if (u.to == null) {
        const n = next(f, cell(u)); if (n < 0) return false;
        if (gate && !gate(n)) return false;
        u.to = n;
      }
      const tx = u.to % W, ty = u.to / W | 0, dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > .05) u.face = Math.sign(dx);
      if (d <= left) { u.x = tx; u.y = ty; u.to = null; left -= d; } else { u.x += dx / d * left; u.y += dy / d * left; left = 0; }
    }
    u.mv = S.run.t; return true;
  }

  // ---------- ダメージ ----------
  function hurt(S, u, raw, src, pierce) {
    if (u.hp <= 0) return 0;
    const R = S.run, def = u.king ? D.KING.def : u.st.def, n = Math.max(raw * .25, raw - (pierce ? 0 : def));
    u.hp -= n; u.hit = R.t;
    if (n >= 1) emit(S, 'dmg', { x: u.x, y: u.y, n: Math.round(n), foe: !!u.hero });
    if (src?.king && perk(S, 'leech')) src.hp = Math.min(src.max, src.hp + n * .12 * perk(S, 'leech'));
    if (src?.k === 'bat') src.hp = Math.min(src.max, src.hp + n * .35);
    if (u.hero && u.k === 'brave' && !u.rage && u.hp > 0 && u.hp < u.max / 2) { u.rage = 1; u.hp += u.max * .2; u.st.atk *= 1.35; emit(S, 'rage', { x: u.x, y: u.y }); }
    if (u.hp > 0) return n;
    if (u.hero) {
      const g = Math.round(u.st.gold * (1 + .2 * perk(S, 'gold'))) + u.loot;
      S.gold += g; R.rep.kills++; R.rep.bounty += g; R.rep.xp += u.st.xp; S.stats.kills++; if (u.st.boss) S.stats.bosses++;
      S.king.xp += u.st.xp;
      while (S.king.xp >= xpNeed(S.king.lv)) { S.king.xp -= xpNeed(S.king.lv); S.king.lv++; S.pend++; emit(S, 'level', { x: R.king.x, y: R.king.y }); }
      if (src?.m) gainXp(S, src, u.st.xp);
      emit(S, 'kill', { x: u.x, y: u.y, g, boss: u.st.boss, k: u.k });
    } else if (u.king) { u.dead = 12; u.dest = null; u.to = null; emit(S, 'kingdown', { x: u.x, y: u.y }); }
    else {
      if (u.k === 'skeleton' && !u.temp && u.life) { u.life = 0; u.hp = u.max * .5; u.rise = 1.2; emit(S, 'rise', { x: u.x, y: u.y }); return n; }
      if (u.m) u.m.down = true;
      emit(S, 'mondown', { x: u.x, y: u.y });
    }
    return n;
  }
  function gainXp(S, u, xp) {
    const m = u.m; m.xp += xp;
    while (m.lv < 10 && m.xp >= 12 * m.lv) {
      m.xp -= 12 * m.lv; m.lv++; const old = u.max; u.st = monStat(S, m); u.max = u.st.hp; u.hp += u.max - old;
      emit(S, 'mlevel', { x: u.x, y: u.y });
    }
  }
  const allies = S => { const a = S.run.mons.filter(m => m.hp > 0 && !m.rise); if (!S.run.king.dead) a.push(S.run.king); return a; };
  const near = (S, u, list, r, doors) => { let b = null, bd = r; for (const v of list) { const d = dist(u, v); if (d <= bd && los(S, u, v, doors)) { bd = d; b = v; } } return b; };
  function strike(S, u, v, atk, foes) {
    if (Math.abs(v.x - u.x) > .05) u.face = Math.sign(v.x - u.x);
    u.atkT = S.run.t;
    if (u.st.range > 2) S.run.shots.push({ x: u.x, y: u.y, v, atk, src: u, aoe: u.st.aoe || 0, k: u.k, hero: !!u.hero });
    else {
      emit(S, 'slash', { x: v.x, y: v.y, foe: !!u.hero });
      if (u.st.aoe) { for (const w of foes) if (dist(w, v) <= u.st.aoe) hurt(S, w, atk, u); } else hurt(S, v, atk, u);
    }
  }

  // ---------- 1ステップ ----------
  function step(S, dt) {
    if (S.phase !== 'battle') return;
    const R = S.run; R.t += dt;
    R.mana = Math.min(manaMax(S), R.mana + manaRegen(S) * dt);
    for (const k in R.cds) R.cds[k] = Math.max(0, R.cds[k] - dt);
    if (R.queue.length && (R.next -= dt) <= 0) { spawnHero(S, R.queue.shift()); R.next = Math.max(.55, 1.5 - S.day * .04); }
    stepObjs(S, dt); stepKing(S, dt);
    for (const u of R.mons) if (u.hp > 0) stepMon(S, u, dt);
    for (const h of R.heroes) if (h.hp > 0 && !h.gone) { stepHero(S, h, dt); if (S.phase !== 'battle') return; }
    for (const s of R.shots) {
      const d = dist(s, s.v), m = 9 * dt;
      if (d <= m) {
        s.done = 1; emit(S, 'boom', { x: s.v.x, y: s.v.y, r: s.aoe, k: s.k });
        if (s.aoe) { for (const w of s.hero ? allies(S) : R.heroes) if (dist(w, s.v) <= s.aoe) hurt(S, w, s.atk, s.src); } else hurt(S, s.v, s.atk, s.src);
      } else { s.x += (s.v.x - s.x) / d * m; s.y += (s.v.y - s.y) / d * m; }
    }
    R.shots = R.shots.filter(s => !s.done);
    R.heroes = R.heroes.filter(h => h.hp > 0 && !h.gone);
    R.mons = R.mons.filter(m => m.hp > 0);
    if (!R.queue.length && !R.heroes.length) finish(S);
  }
  function stepObjs(S, dt) {
    const R = S.run, pw = 1 + .18 * perk(S, 'trap');
    for (const i in S.objs) {
      const o = S.objs[i], r = R.objs[i], d = D.OBJ[o.k], p = { x: i % W, y: i / W | 0 };
      r.cd = Math.max(0, r.cd - dt);
      if (o.k === 'spring') { for (const u of allies(S)) if (u.hp < u.max && dist(u, p) <= 3) u.hp = Math.min(u.max, u.hp + (5 + u.max * .012) * objPower(S, o) * dt); continue; }
      if (d.tab !== 'trap' || o.k === 'door' || r.off || r.cd > 0) continue;
      const on = R.heroes.filter(h => h.hp > 0 && cell(h) === +i); if (!on.length) continue;
      const th = on.find(h => h.k === 'thief' && !(h.seen ||= {})[i]);
      if (th) { th.seen[i] = 1; if (Math.random() < .35) { r.off = true; emit(S, 'disarm', p); continue; } }
      const n = d.dmg * objPower(S, o) * pw;
      if (o.k === 'swamp') { for (const h of on) { h.slow = .3; hurt(S, h, n * dt, null, true); h.tox = R.t; } continue; }
      r.cd = d.cd; r.hot = R.t; emit(S, 'trap', { ...p, k: o.k, r: d.aoe });
      for (const h of o.k === 'flame' ? R.heroes.filter(h => dist(h, p) <= d.aoe) : on) {
        hurt(S, h, n, null, true); if (d.stun) h.stun = Math.max(h.stun, (h.st.boss ? .5 : 1) * (d.stun + .4 * (o.lv - 1)));
      }
    }
  }
  function stepKing(S, dt) {
    const R = S.run, k = R.king, st = kingStat(S); k.st = st; k.cd -= dt;
    if (k.max !== st.hp) { k.hp += Math.max(0, st.hp - k.max); k.max = st.hp; }
    if (k.dead) { k.dead -= dt; if (k.dead <= 0) { k.dead = 0; k.hp = k.max; k.x = D.THRONE[0]; k.y = D.THRONE[1] - 1; emit(S, 'rise', { x: k.x, y: k.y }); } return; }
    if (k.dest != null) {
      walk(S, k, field(S, k.dest, 'm'), dt, st.spd);
      if (k.to == null && cell(k) === k.dest) k.dest = null;
    }
    if (R.t - (k.hit ?? -9) > 3) k.hp = Math.min(k.max, k.hp + k.max * .03 * dt);
    const v = near(S, k, R.heroes.filter(h => h.hp > 0), st.range);
    if (v && k.cd <= 0) {
      k.cd = st.rate; k.atkT = R.t; if (Math.abs(v.x - k.x) > .05) k.face = Math.sign(v.x - k.x);
      emit(S, 'claw', { x: v.x, y: v.y });
      for (const h of R.heroes) if (h.hp > 0 && (h === v || (dist(h, k) <= st.range && los(S, h, k)))) hurt(S, h, st.atk * (h === v ? 1 : .5), k);
    }
  }
  function stepMon(S, u, dt) {
    const R = S.run; u.cd -= dt;
    if (u.rise) { u.rise = Math.max(0, u.rise - dt); return; }
    if (u.temp && (u.temp -= dt) <= 0) { u.hp = 0; emit(S, 'mondown', { x: u.x, y: u.y }); return; }
    const foes = R.heroes.filter(h => h.hp > 0), v = near(S, u, foes, u.st.range);
    if (v) {
      if (u.cd <= 0) {
        u.cd = u.st.rate; let atk = u.st.atk;
        for (const i in S.objs) if (S.objs[i].k === 'banner' && dist(u, { x: i % W, y: i / W | 0 }) <= 3) { atk *= 1 + .1 + .15 * S.objs[i].lv; break; }
        strike(S, u, v, atk, foes);
      }
      return;
    }
    let tgt = null, bd = u.st.ag + .5; const c = cell(u);
    for (const h of foes) { const hc = cell(h), d = field(S, hc, 'm')[c]; if (d <= bd && field(S, hc, 'm')[u.home] <= u.st.ag + 3) { bd = d; tgt = hc; } }
    if (tgt != null) walk(S, u, field(S, tgt, 'm'), dt, u.st.spd);
    else if (c !== u.home || u.to != null) walk(S, u, field(S, u.home, 'm'), dt, u.st.spd);
    else u.hp = Math.min(u.max, u.hp + u.max * .015 * dt);
  }
  function stepHero(S, h, dt) {
    const R = S.run; h.cd -= dt;
    if (h.stun > 0) { h.stun -= dt; return; }
    h.slow = Math.max(0, h.slow - dt);
    const spd = h.st.spd * (h.slow > 0 ? D.OBJ.swamp.slow : 1), c = cell(h);
    if (h.k === 'priest' && h.cd <= 0 && (h.heals ??= 10) > 0) { // 回数制限: 僧侶同士の回復合戦で戦闘が終わらなくなるのを防ぐ
      const w = R.heroes.filter(q => q.hp > 0 && q.hp < q.max * .85 && dist(q, h) <= 3).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
      if (w) { h.heals--; const n = 14 + S.day * 1.5; w.hp = Math.min(w.max, w.hp + n); h.cd = h.st.rate; h.atkT = R.t; emit(S, 'heal', { x: w.x, y: w.y, n: Math.round(n) }); return; }
    }
    // 盗賊: 宝物庫 → 盗む → 入口へ逃走
    let goal = THR, sneaky = false;
    if (h.k === 'thief') {
      if (h.loot) { goal = ENT; sneaky = true; if (c === ENT && h.to == null) { h.gone = true; R.rep.stolen += h.loot; S.stats.stolen += h.loot; emit(S, 'stolen', { n: h.loot }); return; } }
      else {
        let bd = INF;
        for (const i in S.objs) if (S.objs[i].k === 'chest' && R.objs[i].loot > 0) { const d = field(S, +i, 't')[c]; if (d < bd) { bd = d; goal = +i; sneaky = true; } }
        if (sneaky && c === goal && h.to == null) {
          h.busy += dt;
          if (h.busy > 1.2) { h.loot = Math.min(S.gold, R.objs[goal].loot); R.objs[goal].loot = 0; S.gold -= h.loot; h.busy = 0; emit(S, 'steal', { x: h.x, y: h.y, n: h.loot }); }
          return;
        }
      }
    }
    if (!sneaky) {
      const foes = allies(S), v = near(S, h, foes, h.st.range, true);
      if (v) { if (h.cd <= 0) { h.cd = h.st.rate; strike(S, h, v, h.st.atk, foes); } return; }
      const th = { x: D.THRONE[0], y: D.THRONE[1] };
      if (dist(h, th) <= Math.max(1.2, h.st.range * .8) && los(S, h, th, true)) {
        if (h.cd <= 0) {
          h.cd = h.st.rate; h.atkT = R.t; S.core -= h.st.atk; emit(S, 'core', { ...th, n: Math.round(h.st.atk) });
          if (S.core <= 0) { S.core = 0; S.phase = 'over'; emit(S, 'over', {}); }
        }
        return;
      }
    }
    const prof = h.k === 'thief' ? 't' : h.k === 'sapper' ? 'd' : 'h';
    walk(S, h, field(S, goal, prof), dt, spd, n => {
      const o = S.objs[n];
      if (S.tiles[n] !== T.FLOOR) {
        h.busy += dt; h.atkT = R.t;
        if (h.busy > 1.5) { h.busy = 0; S.tiles[n] = T.FLOOR; changed(S); emit(S, 'breach', { x: n % W, y: n / W | 0 }); }
        return false;
      }
      if (o?.k === 'door') {
        if (h.cd <= 0) {
          h.cd = h.st.rate; h.atkT = R.t; const r = R.objs[n]; r.hp -= h.st.atk; r.hot = R.t; emit(S, 'knock', { x: n % W, y: n / W | 0 });
          if (r.hp <= 0) { delete S.objs[n]; delete R.objs[n]; changed(S); emit(S, 'break', { x: n % W, y: n / W | 0 }); }
        }
        return false;
      }
      return true;
    });
  }

  // ---------- 魔王の操作 ----------
  function order(S, i) {
    const k = S.run?.king; if (!k || k.dead || S.tiles[i] !== T.FLOOR) return false;
    // 進行中の一歩を取り消し、いまの足場から向かい直す(逆走でも引っかからない)
    if (k.to != null) { const c = cell(k); if (field(S, i, 'm')[k.to] > field(S, i, 'm')[c]) k.to = c; }
    k.dest = i; return true;
  }
  function cast(S, k, x, y) {
    const R = S.run, d = D.SPELL[k]; if (S.phase !== 'battle') return '戦闘中しか使えない';
    if (R.king.dead) return '魔王は復活を待っている';
    if (R.cds[k] > 0) return 'まだ唱えられない';
    if (R.mana < d.mana) return '魔力が足りない';
    if (!d.aim) { x = R.king.x; y = R.king.y; }
    const p = { x, y }, pw = 1 + .3 * perk(S, 'spell');
    if (k === 'summon' && S.tiles[at(Math.round(x), Math.round(y))] !== T.FLOOR) return '床の上に召喚しよう';
    R.mana -= d.mana; R.cds[k] = d.cd; R.king.atkT = R.t;
    if (k === 'fire') { for (const h of R.heroes) if (dist(h, p) <= d.r) hurt(S, h, (38 + S.king.lv * 7) * pw, R.king, true); }
    if (k === 'fear') { for (const h of R.heroes) if (dist(h, p) <= d.r) h.stun = Math.max(h.stun, h.st.boss ? 1.5 : 3); }
    if (k === 'heal') { for (const u of allies(S)) if (dist(u, p) <= d.r) u.hp = Math.min(u.max, u.hp + u.max * .45 * pw); }
    if (k === 'summon') {
      const i = at(Math.round(x), Math.round(y));
      for (let n = 0; n < 3; n++) { const st = monStat(S, { k: 'skeleton', lv: Math.min(10, 1 + S.king.lv / 2 | 0) }); R.mons.push({ k: 'skeleton', st, x: i % W, y: i / W | 0, home: i, hp: st.hp * .7, max: st.hp, cd: n * .2, temp: 16, face: 1, ox: (n - 1) * .25 }); }
    }
    emit(S, 'cast', { k, x, y, r: d.r }); return null;
  }

  // ---------- 1日の終わり ----------
  function finish(S) {
    const R = S.run, rep = { day: S.day, ...R.rep, income: income(S), revive: 0, downed: 0 };
    S.gold += rep.income;
    for (const m of S.mons) if (m.down) { const c = reviveCost(m); if (S.gold >= c) { S.gold -= c; rep.revive += c; m.down = false; } else rep.downed++; }
    S.core = Math.min(coreMax(S), Math.round(S.core + coreMax(S) * .15));
    S.report = rep; S.run = null; changed(S);
    S.phase = S.day === D.FINAL_DAY && !S.endless ? 'won' : 'build';
    S.day++; emit(S, 'finish', { won: S.phase === 'won' });
  }
  function perkChoices(S) {
    const r = rng(S.seed + (S.king.lv - S.pend) * 104729), p = Object.keys(D.PERK), out = [];
    while (out.length < 3) out.push(p.splice(r() * p.length | 0, 1)[0]);
    return out;
  }
  function choosePerk(S, k) {
    if (!S.pend || !perkChoices(S).includes(k)) return;
    S.king.perks[k] = perk(S, k) + 1; S.pend--; if (k === 'core') S.core += 120;
  }
  const goEndless = S => { if (S.phase === 'won') { S.phase = 'build'; S.endless = true; } };

  return { T, W, H, ENT, THR, INF, at, inb, cell, dist, rng, create, load, save, init, perk, count, price, cap, capUsed, coreMax, manaMax, income, xpNeed, monStat, kingStat, objPower, upCost, reviveCost,
    field, route, reserved, monAt, spotErr, dig, fill, place, moveMon, upgrade, sell, revive, wave, start, step, order, cast, perkChoices, choosePerk, goEndless };
})();
if (typeof module !== 'undefined') module.exports = Sim;
