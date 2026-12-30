// 画面・入力・描画ループ。ゲームの規則は sim.js にだけ書く。
(() => {
  const D = DATA, { W, H, at } = Sim, $ = id => document.getElementById(id), KEY = 'maou.save.v1';
  const cv = $('cv'), g = cv.getContext('2d'), stage = $('stage'), panel = $('panel'), modal = $('modal');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let S = null, tool = 'dig', tab = 'work', sel = null, moving = null, aim = null, speed = 1, paused = false, undo = [], diff = 'normal';
  let hover = null, parts = [], texts = [], rings = [], shake = 0, now = 0, trail = [], trailVer = -1, saved = null;
  const cam = { x: 0, y: 0, z: 32 }; let vw = 1, vh = 1, dpr = 1, ready = false;

  // ---------- 保存 ----------
  try { saved = localStorage.getItem(KEY); } catch {}
  if (saved && !Sim.load(saved)) saved = null;
  const persist = () => { if (S?.phase === 'build' || S?.phase === 'won') { saved = Sim.save(S); try { localStorage.setItem(KEY, saved); } catch {} } };
  const wipe = () => { saved = null; try { localStorage.removeItem(KEY); } catch {} };

  // ---------- 小物 ----------
  let tt; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 1700); };
  let bt; const banner = m => { $('banner').textContent = m; $('banner').classList.add('on'); clearTimeout(bt); bt = setTimeout(() => $('banner').classList.remove('on'), 1700); };
  const icons = root => root.querySelectorAll('canvas[data-i]').forEach(c => Art.icon(c, c.dataset.i, +c.dataset.s || 28));
  const ic = (k, s = 44) => `<canvas data-i="${k}" data-s="${s}"></canvas>`;
  const def = k => D.MON[k] || D.OBJ[k];

  // ---------- 編集(取り消し付き) ----------
  function edit(fn, quiet) {
    const before = Sim.save(S), e = fn();
    if (e) { if (!quiet) { toast(e); Sound.play('err'); } return false; }
    undo.push(before); if (undo.length > 40) undo.shift();
    persist(); draw(); return true;
  }
  function doUndo() {
    if (!undo.length || S?.phase !== 'build') return;
    S = Sim.load(undo.pop()); sel = moving = null; stale = true; trailVer = -1; persist(); draw();
  }

  // ---------- パネル ----------
  const TOOLS = { work: [['dig', '掘る', D.DIG + 'G', '岩を掘って通路を広げる。金鉱は+30G、魔晶石は+60G。なぞって連続で掘れる。'], ['fill', '埋める', D.FILL + 'G', '通路を岩に戻す。遠回りさせるほど罠が活きる。'], ['look', '調べる', '', '魔物や設置物を選んで強化・移動・売却。ドラッグで地図を動かす。']] };
  let wasPhase = null;
  function draw() {
    if (!S) return;
    const battle = S.phase === 'battle';
    $('day').textContent = S.day + '日目' + (S.endless ? ' 無限' : '');
    $('undo').hidden = battle; $('undo').disabled = !undo.length; $('pause').hidden = !battle; $('speed').hidden = !battle;
    $('speed').textContent = '×' + speed; $('pause').textContent = paused ? '再開' : '停止';
    hud(); guide();
    const old = panel.querySelector('.cards'), sc = old && [old.scrollTop, old.scrollLeft, old.dataset.t];
    if (battle) drawBattle(); else drawBuild();
    const nw = panel.querySelector('.cards'); if (nw && sc && sc[2] === tab) { nw.scrollTop = sc[0]; nw.scrollLeft = sc[1]; }
    icons(panel);
    if (wasPhase !== S.phase) { wasPhase = S.phase; resize(); }
  }
  function hud() {
    $('gold').textContent = S.gold.toLocaleString(); $('cap').textContent = `${Sim.capUsed(S)}/${Sim.cap(S)}`;
    const m = Sim.coreMax(S), c = Math.ceil(S.core); $('coreBar').style.width = Math.min(100, c / m * 100) + '%'; $('coreTxt').textContent = `${c}/${m}`;
  }
  function foeList() {
    const n = {}; for (const k of Sim.wave(S)) n[k] = (n[k] || 0) + 1;
    return Object.entries(n).sort((a, b) => (D.HERO[b[0]].boss || 0) - (D.HERO[a[0]].boss || 0)).map(([k, v]) => `<button data-foe="${k}" aria-label="${D.HERO[k].name} ${v}人">${ic(k, 38)}×${v}</button>`).join('');
  }
  function drawBuild() {
    const names = { work: '工事', trap: '罠', room: '施設', mon: '魔物' };
    let body;
    const m = sel != null && Sim.monAt(S, sel), o = sel != null && S.objs[sel];
    if (m || o) body = info(m, o);
    else {
      const list = tab === 'work' ? TOOLS.work.map(([k, n, c, d]) => ({ k, n, c, d }))
        : Object.entries(tab === 'mon' ? D.MON : D.OBJ).filter(([, d]) => tab === 'mon' || d.tab === tab).map(([k, d]) => ({ k, n: d.name + (d.cap > 1 ? ` (枠${d.cap})` : ''), c: Sim.price(S, k) + 'G', d: d.desc, day: d.day, poor: S.gold < Sim.price(S, k) }));
      body = `<div class="cards" data-t="${tab}">` + list.map(q => { const lock = q.day > S.day; return `<button class="card${tool === q.k ? ' on' : ''}${q.poor ? ' poor' : ''}" data-tool="${q.k}" ${lock ? 'disabled' : ''}>${ic(q.k)}<b>${q.n}</b><em>${lock ? q.day + '日目' : q.c}</em><small>${q.d}</small></button>`; }).join('') + '</div>';
    }
    panel.innerHTML = `<div class="tabs" role="tablist">${Object.entries(names).map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k && !m && !o}">${n}</button>`).join('')}</div>${body}
      <div class="next"><b>今日の侵入者</b><div class="foes">${foeList()}</div></div><button id="go" class="primary">侵入者を迎え撃つ</button>`;
  }
  function info(m, o) {
    const k = (m || o).k, d = def(k); let s;
    if (m) {
      const st = Sim.monStat(S, m);
      s = `<p>Lv${m.lv}　体力${st.hp}　攻撃${Math.round(st.atk)}　防御${st.def}</p><p>${m.lv < 10 ? `次のLvまで経験値 ${12 * m.lv - m.xp}` : '最高レベル'}</p>${m.down ? '<p><b>倒れている。蘇生するまで戦えない。</b></p>' : ''}
      <div class="row">${m.down ? `<button class="primary" data-act="revive">蘇生 ${Sim.reviveCost(m)}G</button>` : `<button class="primary" data-act="move">${moving ? '移動先をタップ' : '移動'}</button>`}`;
    } else {
      const p = Sim.objPower(S, o), v = d.dmg ? `威力${Math.round(d.dmg * p * (1 + .18 * Sim.perk(S, 'trap')))}${k === 'swamp' ? '/秒' : ''}` : d.hp ? `耐久${Math.round(d.hp * p)}` : '';
      s = `<p>Lv${o.lv}　${v}</p><p>${d.desc}</p><div class="row">${o.lv < 3 ? `<button class="primary" data-act="up">強化 ${Sim.upCost(o)}G</button>` : ''}`;
    }
    return `<div class="info">${ic(k, 64)}<h2>${d.name}</h2>${s}<button data-act="sell">${m ? '解雇' : '売却'} +${Math.floor((m || o).paid * (m?.down ? .4 : .7))}G</button><button data-act="close">閉じる</button></div></div>`;
  }
  function drawBattle() {
    panel.innerHTML = `<div class="meter"><b>魔王 Lv${S.king.lv}</b><span class="bar"><i id="kBar"></i></span><span id="kTxt"></span><b>魔力</b><span class="bar"><i id="mBar"></i></span><span id="mTxt"></span></div>
      <div class="spells">${Object.entries(D.SPELL).map(([k, d]) => `<button data-spell="${k}" class="${aim === k ? 'on' : ''}">${ic(k, 40)}<b>${d.name}</b><small>魔力${d.mana}</small><small class="d">${d.desc}</small><i></i></button>`).join('')}</div>
      <div class="next"><b id="left"></b></div>`;
    live();
  }
  function live() {
    const R = S.run; if (!R || !$('kBar')) return;
    const k = R.king, mm = Sim.manaMax(S);
    $('kBar').style.width = (k.dead ? 0 : k.hp / k.max * 100) + '%'; $('kTxt').textContent = k.dead ? `復活まで${Math.ceil(k.dead)}秒` : Math.ceil(k.hp);
    $('mBar').style.width = R.mana / mm * 100 + '%'; $('mTxt').textContent = Math.floor(R.mana);
    $('left').textContent = `残りの侵入者 ${R.queue.length + R.heroes.length}人　討伐 ${R.rep.kills}人`;
    for (const b of panel.querySelectorAll('[data-spell]')) { const s = b.dataset.spell, d = D.SPELL[s]; b.lastElementChild.style.height = (R.cds[s] || 0) / d.cd * 100 + '%'; b.style.opacity = R.mana < d.mana || k.dead ? .5 : 1; }
  }
  // 初日の手引き。実際の状態を見て次の一手を示す。
  function guide() {
    let t = '';
    if (moving) t = '移動先の床をタップ';
    else if (S.day === 1 && S.phase === 'build') {
      const k = Object.values(S.objs).map(o => o.k);
      t = !k.includes('spike') ? '光る点線が侵入者の通り道。「罠」からトゲ床を道の上に置こう' : !S.mons.length ? 'つぎは「魔物」から守り手を雇って、罠の近くに置こう' : '準備ができたら「侵入者を迎え撃つ」。残ったゴールドでさらに備えてもいい';
    } else if (S.day === 1 && S.phase === 'battle') t = '床をタップすると魔王が移動し、近くの敵を自動で攻撃する';
    $('guide').textContent = t; $('guide').hidden = !t;
  }

  function pickTool(k) { tool = k; sel = moving = null; draw(); }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S) return; const d = b.dataset;
    if (d.tab) { tab = d.tab; sel = moving = null; if (tab === 'work' && !['dig', 'fill'].includes(tool)) tool = 'dig'; else if (tab !== 'work' && (D.MON[tool] ? 'mon' : D.OBJ[tool]?.tab) !== tab) tool = 'look'; draw(); }
    else if (d.tool) pickTool(tool === d.tool && d.tool !== 'look' ? 'look' : d.tool);
    else if (d.foe) { const h = D.HERO[d.foe]; toast(`${h.name}: ${h.desc || (h.range > 2 ? '離れて攻撃する' : '玉座へまっすぐ進む')}`); }
    else if (d.spell) spell(d.spell);
    else if (b.id === 'go') begin();
    else if (d.act) {
      const m = Sim.monAt(S, sel);
      if (d.act === 'close') { sel = moving = null; draw(); }
      if (d.act === 'move') { moving = moving ? null : m.id; draw(); }
      if (d.act === 'up') edit(() => Sim.upgrade(S, sel));
      if (d.act === 'revive') edit(() => Sim.revive(S, m.id));
      if (d.act === 'sell') { const i = sel; if (edit(() => Sim.sell(S, i))) { sel = null; draw(); } }
    }
  });
  function begin() { if (S?.phase !== 'build' || !modal.hidden) return; persist(); undo = []; sel = moving = aim = null; paused = false; Sim.start(S); draw(); banner(`${S.day}日目　侵入者が来た`); }
  function spell(k) {
    if (!S?.run) return;
    if (D.SPELL[k].aim) { aim = aim === k ? null : k; if (aim) toast(`${D.SPELL[k].name}: 狙う場所をタップ`); drawBattle(); icons(panel); }
    else castAt(k, 0, 0);
  }
  function castAt(k, x, y) { const e = Sim.cast(S, k, x, y); if (e) { toast(e); Sound.play('err'); } aim = null; drawBattle(); icons(panel); }

  // ---------- ダイアログ ----------
  let onModal = null;
  function open(html, fn, cls = '') { modal.className = cls; modal.innerHTML = html; modal.hidden = false; onModal = fn; icons(modal); }
  const close = () => { modal.hidden = true; modal.innerHTML = ''; onModal = null; };
  modal.addEventListener('click', e => { const b = e.target.closest('button'); if (b && onModal) onModal(b.dataset.a, b); });
  function title() {
    S = null; wasPhase = null; $('app').style.visibility = 'hidden'; cv.style.visibility = 'visible';
    cv.style.position = 'fixed'; cv.style.zIndex = 4; resize();
    open(`<div class="hero"><h1>魔王の<br>ダンジョン工房</h1><p>掘って、仕掛けて、迎え撃て。${D.FINAL_DAY}日目に来る伝説の勇者を倒せば、世界はあなたのもの。</p>
      <div class="diff" role="group" aria-label="難易度">${Object.entries(D.DIFF).map(([k, d]) => `<button data-a="d" data-k="${k}" aria-pressed="${k === diff}">${d.name}</button>`).join('')}</div>
      <div class="row">${saved ? `<button class="primary" data-a="cont">つづきから (${JSON.parse(saved).day}日目)</button>` : ''}<button class="${saved ? '' : 'primary'}" data-a="new">はじめから</button><button data-a="help">遊び方</button></div></div>`,
      (a, b) => {
        if (a === 'd') { diff = b.dataset.k; modal.querySelectorAll('.diff button').forEach(q => q.setAttribute('aria-pressed', q === b)); }
        if (a === 'help') help(title);
        if (a === 'cont') enter(Sim.load(saved));
        if (a === 'new') { if (saved && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '記録を消して始める'; return; } enter(Sim.create(diff)); persist(); }
      }, 'title');
  }
  function enter(s) {
    close(); S = s; undo = []; sel = moving = aim = null; tool = S.day === 1 ? 'look' : 'dig'; tab = S.day === 1 ? 'trap' : 'work'; paused = false; stale = true; trailVer = -1; parts = []; texts = []; rings = [];
    $('app').style.visibility = ''; cv.style.cssText = ''; draw(); resize(); fit(true); after();
  }
  function help(back) {
    open(`<div class="sheet"><h2>遊び方</h2><ul><li><b>準備</b>: 岩を掘って迷宮を作り、罠・施設・魔物を置く。点線は侵入者の通り道。</li><li><b>迎撃</b>: 床をタップすると魔王が動き、近くの敵を自動で攻撃する。魔法は選んでから狙う場所をタップ。</li><li><b>負け</b>: 玉座の魔王核が壊れると終わり。魔王は倒れても12秒で復活する。</li><li>倒れた魔物は翌朝、雇用費の25%で自動的に蘇る。生き残って敵を倒した魔物は育つ。</li><li>盗賊は宝物庫を狙い、坑夫は岩を掘って近道を作る。</li><li><b>地図</b>: 2本指で拡大・移動。「調べる」のときは1本指でも動かせる。</li><li><b>キーボード</b>: 矢印/WASDで魔王、1〜4で魔法、スペースで開始・停止、Ctrl+Zで戻す。</li></ul><div class="row"><button class="primary" data-a="ok">わかった</button></div></div>`, () => { close(); back?.(); });
  }
  function menu() {
    const was = paused; paused = true;
    open(`<div class="sheet"><h2>メニュー</h2><p>準備中の状態はこのブラウザに自動で保存される。戦闘中にやめると、その日の準備からやり直しになる。</p><div class="row"><button class="primary" data-a="back">ゲームに戻る</button><button data-a="help">遊び方</button><button data-a="snd">効果音: ${Sound.on ? 'オン' : 'オフ'}</button><button data-a="title">タイトルへ</button></div></div>`, (a, b) => {
      if (a === 'snd') { Sound.toggle(); b.textContent = '効果音: ' + (Sound.on ? 'オン' : 'オフ'); }
      if (a === 'back') { paused = was; close(); draw(); }
      if (a === 'help') help(() => { paused = was; menu(); });
      if (a === 'title') title();
    });
  }
  // 戦闘後の流れ: 報告 → 成長 → 勝利画面 → 準備
  function after() {
    if (S.pend) return levelUp();
    if (S.phase === 'won') return won();
    close(); draw();
  }
  function report() {
    const r = S.report;
    open(`<div class="sheet"><h2>${r.day}日目を守り抜いた</h2><dl><dt>討伐した侵入者</dt><dd>${r.kills}人</dd><dt>討伐の報酬</dt><dd>+${r.bounty}G</dd><dt>領地の収入</dt><dd>+${r.income}G</dd>${r.stolen ? `<dt>盗まれた財宝</dt><dd>-${r.stolen}G</dd>` : ''}${r.revive ? `<dt>魔物の蘇生費</dt><dd>-${r.revive}G</dd>` : ''}</dl>${r.downed ? `<p>資金が足りず、${r.downed}体が倒れたまま。「調べる」から蘇生できる。</p>` : ''}${unlocks()}<div class="row"><button class="primary" data-a="ok">つづける</button></div></div>`, after);
  }
  const unlocks = () => { const u = [...Object.entries(D.OBJ), ...Object.entries(D.MON)].filter(([, d]) => d.day === S.day); return u.length ? `<p><b>新たに解放:</b> ${u.map(([, d]) => d.name).join('、')}</p>` : ''; };
  function levelUp() {
    open(`<div class="sheet"><h2>魔王の力が増した</h2><p>ひとつ選ぼう。${S.pend > 1 ? `（あと${S.pend}回）` : ''}</p><div class="perks">${Sim.perkChoices(S).map(k => `<button data-a="${k}"><strong>${D.PERK[k].name}</strong><span>${D.PERK[k].desc}</span><span>${Sim.perk(S, k) ? '現在 Lv' + Sim.perk(S, k) : '新しい力'}</span></button>`).join('')}</div></div>`,
      a => { Sim.choosePerk(S, a); Sound.play('level'); persist(); after(); });
  }
  const tally = () => `<dl><dt>討伐した侵入者</dt><dd>${S.stats.kills}人</dd><dt>討ち取った英雄</dt><dd>${S.stats.bosses}人</dd><dt>魔王のレベル</dt><dd>${S.king.lv}</dd></dl>`;
  function won() {
    Sound.play('win');
    open(`<div class="sheet">${ic('king', 120)}<h2>世界征服、完了</h2><p>伝説の勇者は敗れ、地上はあなたの領土になった。</p>${tally()}<div class="row"><button class="primary" data-a="go">無限の侵攻に挑む</button><button data-a="title">タイトルへ</button></div></div>`,
      a => { if (a === 'go') { Sim.goEndless(S); persist(); close(); draw(); } else title(); });
  }
  function over() {
    open(`<div class="sheet"><h2>魔王核、崩壊</h2><p>${S.day}日目、ダンジョンは陥落した。</p>${tally()}<div class="row">${saved ? '<button class="primary" data-a="retry">この日の準備からやり直す</button>' : ''}<button data-a="new">最初から挑む</button><button data-a="title">タイトルへ</button></div></div>`,
      a => { if (a === 'retry') enter(Sim.load(saved)); if (a === 'new') { diff = S.diff; wipe(); enter(Sim.create(diff)); persist(); } if (a === 'title') title(); });
  }

  // ---------- カメラ ----------
  const minZ = () => Math.min(vw / W, vh / H);
  function clampCam() {
    cam.z = Math.max(minZ(), Math.min(90, cam.z)); const w = W * cam.z, h = H * cam.z;
    cam.x = w <= vw ? (vw - w) / 2 : Math.min(0, Math.max(vw - w, cam.x)); cam.y = h <= vh ? (vh - h) / 2 : Math.min(0, Math.max(vh - h, cam.y));
  }
  function zoom(f, px = vw / 2, py = vh / 2) { const z = Math.max(minZ(), Math.min(90, cam.z * f)); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; clampCam(); }
  function fit(start) { cam.z = start ? Math.max(minZ(), 27) : minZ(); cam.x = cam.y = 0; clampCam(); }
  function resize() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const full = Math.abs(cam.z - minZ()) < .01; vw = r.width; vh = r.height; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); if (full) cam.z = minZ(); clampCam();
    if (ready) S ? scene() : poster(); // 寸法変更で消えた画面をすぐ描き直す(ちらつき防止)
  }
  $('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(1 / 1.35); $('zfit').onclick = () => fit();
  $('undo').onclick = doUndo; $('menu').onclick = menu;
  $('speed').onclick = () => { speed = speed % 3 + 1; draw(); }; $('pause').onclick = () => { paused = !paused; draw(); };

  // ---------- 入力 ----------
  const ptr = new Map(); let g1 = null, pinch = null;
  const world = e => { const r = cv.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top, x: (e.clientX - r.left - cam.x) / cam.z - .5, y: (e.clientY - r.top - cam.y) / cam.z - .5 }; };
  const tile = p => { const x = Math.round(p.x), y = Math.round(p.y); return Sim.inb(x, y) ? at(x, y) : -1; };
  const painting = () => S?.phase === 'build' && !moving && (tool === 'dig' || tool === 'fill');
  function paint(p, first) {
    const i = tile(p); if (i < 0 || g1.seen.has(i)) return; g1.seen.add(i);
    const before = g1.snap ??= Sim.save(S), e = Sim[tool](S, i);
    if (e) { if (first || e.includes('ゴールド')) { toast(e); Sound.play('err'); } return; }
    if (!g1.pushed) { undo.push(before); if (undo.length > 40) undo.shift(); g1.pushed = 1; } stale = true; hud();
  }
  cv.addEventListener('pointerdown', e => {
    if (!S) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
    const p = world(e); ptr.set(e.pointerId, p);
    if (ptr.size === 1) g1 = { p, moved: false, cx: cam.x, cy: cam.y, seen: new Set(), pan: e.button > 0 || !painting() };
    else { endPaint(); g1 = null; pinch = null; }
  });
  cv.addEventListener('pointermove', e => {
    if (!S) return; const p = world(e); if (e.pointerType !== 'touch') hover = p;
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, p);
    if (ptr.size >= 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.px - b.px, a.py - b.py), mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
      if (pinch) { cam.x += mx - pinch.mx; cam.y += my - pinch.my; zoom(d / Math.max(1, pinch.d), mx, my); }
      pinch = { d, mx, my }; return;
    }
    if (!g1) return;
    if (!g1.moved && Math.hypot(p.px - g1.p.px, p.py - g1.p.py) > 8) { g1.moved = true; if (!g1.pan) paint(g1.p, true); g1.last = g1.p; }
    if (!g1.moved) return;
    if (g1.pan) { cam.x = g1.cx + p.px - g1.p.px; cam.y = g1.cy + p.py - g1.p.py; clampCam(); }
    else { const n = Math.ceil(Math.hypot(p.x - g1.last.x, p.y - g1.last.y) * 2) || 1; for (let i = 1; i <= n; i++) paint({ x: g1.last.x + (p.x - g1.last.x) * i / n, y: g1.last.y + (p.y - g1.last.y) * i / n }); g1.last = p; }
  });
  function endPaint() { if (g1?.pushed) { persist(); draw(); } }
  const up = e => {
    if (!ptr.delete(e.pointerId)) return; pinch = null; const q = g1; if (ptr.size) return;
    if (q && e.type === 'pointerup' && !q.moved) { if (q.pan) tap(q.p); else paint(q.p, true); }
    endPaint(); g1 = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => hover = null);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!S) return; const p = world(e); zoom(Math.exp(-e.deltaY * .0015), p.px, p.py); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
  function tap(p) {
    const i = tile(p); if (i < 0) return;
    if (S.phase === 'battle') {
      if (aim) return castAt(aim, p.x, p.y);
      // 壁際のタップは最寄りの床に吸着させる
      let b = -1, bd = 1.6; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const tx = Math.round(p.x) + x, ty = Math.round(p.y) + y; if (Sim.inb(tx, ty) && S.tiles[at(tx, ty)] === 1) { const d = Math.hypot(tx - p.x, ty - p.y); if (d < bd) { bd = d; b = at(tx, ty); } } }
      if (b >= 0 && Sim.order(S, b)) rings.push({ x: b % W, y: b / W | 0, r: .5, t: now, life: .4, col: '#ffd24a' }); return;
    }
    if (S.phase !== 'build') return;
    if (moving) { const id = moving; if (edit(() => Sim.moveMon(S, id, i))) { moving = null; sel = i; draw(); } return; }
    if (S.objs[i] || Sim.monAt(S, i)) { sel = i; return draw(); }
    if (def(tool)) { const k = tool; edit(() => Sim.place(S, k, i)); return; }
    if (sel != null) { sel = null; draw(); }
  }
  const held = new Set(), DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener('keydown', e => {
    if (!S || !modal.hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); return doUndo(); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (DIR[e.code]) { e.preventDefault(); held.add(e.code); }
    if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (S.phase === 'battle') { paused = !paused; draw(); } else begin(); }
    if (/^Digit[1-4]$/.test(e.code) && S.run) spell(Object.keys(D.SPELL)[e.code[5] - 1]);
    if (e.code === 'Escape') { aim = sel = moving = null; if (S.phase === 'build') tool = 'look'; draw(); }
  });
  addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', () => held.clear());
  function steer() {
    const k = S.run?.king; if (!k || !held.size) return;
    const [dx, dy] = DIR[[...held].at(-1)], c = k.to ?? Sim.cell(k), n = c + dx + dy * W;
    if (Math.hypot(k.x - c % W, k.y - (c / W | 0)) < .25 && S.tiles[n] === 1) Sim.order(S, n);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S?.run && !paused) { paused = true; draw(); } });

  // ---------- 演出 ----------
  const spark = (x, y, n, col, v = 2) => { if (calm.matches) n = Math.ceil(n / 3); for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * 6.28, s = v * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: now, life: .3 + Math.random() * .4, col, r: .04 + Math.random() * .06 }); } };
  const pop = (x, y, s, col, big) => { if (texts.length < 70) texts.push({ x: x + Math.random() * .3 - .15, y: y - .5, s, col, t: now, big }); };
  function effects() {
    for (const e of S.fx) switch (e.t) {
      case 'dmg': if (e.n >= 1) pop(e.x, e.y, e.n, e.foe ? '#fff' : '#ff8a70'); break;
      case 'kill': spark(e.x, e.y, e.boss ? 40 : 12, '#ffd24a', e.boss ? 4 : 2); pop(e.x, e.y - .3, '+' + e.g + 'G', '#ffd24a', 1); Sound.play('kill'); if (e.boss) { banner(D.HERO[e.k].name + ' 討伐'); shake = .4; } break;
      case 'slash': spark(e.x, e.y - .1, 3, '#fff'); Sound.play('slash'); break;
      case 'claw': rings.push({ ...e, claw: 1, t: now, life: .22 }); Sound.play('claw'); break;
      case 'trap': if (e.r) rings.push({ x: e.x, y: e.y, r: e.r, t: now, life: .4, col: '#ff7a3d', fill: 1 }); spark(e.x, e.y, 6, e.k === 'spike' ? '#e8edf0' : '#ff9a3d'); Sound.play(e.r ? 'boom' : 'trap'); break;
      case 'boom': spark(e.x, e.y, 6, '#ffb050'); if (e.r) { rings.push({ x: e.x, y: e.y, r: e.r, t: now, life: .3, col: '#ff9a3d', fill: 1 }); Sound.play('boom'); } break;
      case 'cast': rings.push({ x: e.x, y: e.y, r: e.r, t: now, life: .5, col: { fire: '#ff5a3c', fear: '#d8202a', summon: '#f1e6cf', heal: '#ff7aa0' }[e.k], fill: 1 }); if (e.k === 'fire') { spark(e.x, e.y, 26, '#ff9a3d', 3.5); shake = Math.max(shake, .15); } Sound.play('cast'); break;
      case 'dig': spark(e.x, e.y, 8, '#a86a58'); if (e.gain) { pop(e.x, e.y, '+' + e.gain + 'G', '#ffd24a', 1); Sound.play('gold'); } else Sound.play('dig'); break;
      case 'fill': case 'place': spark(e.x, e.y, 8, '#e9dfc9'); Sound.play('place'); break;
      case 'up': case 'mlevel': rings.push({ x: e.x, y: e.y, r: .7, t: now, life: .5, col: '#ffd24a' }); if (e.t === 'mlevel') pop(e.x, e.y, 'Lv UP', '#ffd24a', 1); Sound.play('up'); break;
      case 'gold': pop(e.x, e.y, '+' + e.n + 'G', '#ffd24a', 1); Sound.play('gold'); break;
      case 'level': rings.push({ x: e.x, y: e.y, r: 1.6, t: now, life: .8, col: '#ff5a3c' }); pop(e.x, e.y - .5, '魔王 Lv UP', '#ff9a7a', 1); Sound.play('level'); break;
      case 'heal': pop(e.x, e.y, '+' + e.n, '#8fe39a'); break;
      case 'core': shake = Math.max(shake, .22); pop(e.x, e.y - .4, '-' + e.n, '#ff5a3c', 1); Sound.play('core'); break;
      case 'boss': banner(D.HERO[e.k].name + ' 出現'); Sound.play('boss'); break;
      case 'rage': banner('勇者が覚醒した'); shake = .4; Sound.play('boss'); break;
      case 'kingdown': toast('魔王が倒れた。12秒後に玉座で復活する'); spark(e.x, e.y, 30, '#a3182c', 3); break;
      case 'mondown': spark(e.x, e.y, 10, '#b9a7a0'); break;
      case 'steal': toast(`盗賊が${e.n}Gを奪った。逃げる前に倒せば取り戻せる`); break;
      case 'stolen': toast(`盗賊に${e.n}Gを持ち逃げされた`); Sound.play('err'); break;
      case 'disarm': pop(e.x, e.y, '罠解除', '#cfe9ee', 1); break;
      case 'breach': spark(e.x, e.y, 16, '#a86a58', 3); toast('坑夫が岩壁を掘り抜いた'); Sound.play('dig'); break;
      case 'knock': spark(e.x, e.y, 3, '#c9ced1'); Sound.play('trap'); break;
      case 'break': toast('鉄の扉が破られた'); Sound.play('boom'); break;
      case 'start': Sound.play('start'); break;
      case 'finish': persist(); aim = null; draw(); setTimeout(() => { if (S?.report && S.phase !== 'battle') report(); }, 700); break;
      case 'over': shake = .8; aim = null; Sound.play('boss'); setTimeout(() => { if (S?.phase === 'over') over(); }, 1100); break;
    }
    S.fx.length = 0;
  }

  // ---------- 描画 ----------
  const TS = 64, ter = document.createElement('canvas'); ter.width = W * TS; ter.height = H * TS; let stale = true, terVer = -1, torchList = [];
  function bar(x, y, w, f, col) { g.fillStyle = '#1a0d12'; g.fillRect(x - w / 2 - .03, y - .03, w + .06, .13); g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, f), .07); }
  function scene() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1f1116'; g.fillRect(0, 0, cv.width, cv.height);
    if (stale || terVer !== S.ver) { Art.terrain(ter.getContext('2d'), S.tiles, TS); torchList = Art.torches(S.tiles); stale = false; terVer = S.ver; }
    const z = cam.z * dpr, sh = shake > 0 && !calm.matches ? shake * 8 * dpr : 0, ox = cam.x * dpr + (Math.random() - .5) * sh, oy = cam.y * dpr + (Math.random() - .5) * sh;
    g.setTransform(z, 0, 0, z, ox, oy); g.drawImage(ter, 0, 0, W, H);
    g.translate(.5, .5); // 以後、整数座標がマスの中心
    const R = S.run, build = S.phase === 'build', rt = R ? R.t : now;
    for (const [x, y] of torchList) Art.torch(g, x, y + .12, .8, now + x);

    if (build) {
      if (trailVer !== S.ver) { trail = Sim.route(S); trailVer = S.ver; }
      g.lineWidth = .1; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#ffd24ab0'; g.setLineDash([.02, .34]); g.lineDashOffset = calm.matches ? 0 : -now * .7;
      g.beginPath(); trail.forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](i % W, i / W | 0)); g.stroke(); g.setLineDash([]);
    }
    const list = [];
    for (const i in S.objs) {
      const o = S.objs[i], r = R?.objs[i], x = i % W, y = i / W | 0, p = { t: now, lv: o.lv, off: r?.off, hot: r && rt - (r.hot ?? -9) < .3, empty: r && r.loot === 0 };
      if (['spike', 'swamp', 'chain', 'flame'].includes(o.k)) Art.obj(g, o.k, x, y, .96, p);
      else list.push([y - .05, () => { Art.obj(g, o.k, x, y, .96, p); if (o.k === 'door' && r) { const m = D.OBJ.door.hp * Sim.objPower(S, o); if (r.hp < m) bar(x, y - .6, .8, r.hp / m, '#c9ced1'); } }]);
    }
    list.push([D.THRONE[1] + .1, () => Art.throne(g, D.THRONE[0], D.THRONE[1], 1.15, now, S.core / Sim.coreMax(S))]);
    const U = (k, u, col) => list.push([u.y + (u.oy || 0), () => {
      const x = u.x + (u.ox || 0), y = u.y + (u.oy || 0), a = Math.max(0, 1 - (rt - (u.atkT ?? -9)) / .22), hit = rt - (u.hit ?? -9) < .09;
      const sc = u.temp ? .8 : .92; if (u.rise) g.globalAlpha = .5;
      Art.unit(g, k, x, y - .08, sc * (hit ? 1.07 : 1), { t: now + (u.id || u.home || 0) * .37, moving: rt - (u.mv ?? -9) < .06, atk: a, face: u.face, rage: u.rage, alpha: u.rise || u.temp ? .8 : 1 }); g.globalAlpha = 1;
      const top = D.HERO[k]?.boss || k === 'dragon' || k === 'king' ? .98 : .62;
      if (u.hp < u.max) bar(x, y - top, D.HERO[k]?.boss ? 1.3 : .62, u.hp / u.max, col);
      if (u.stun > 0) { g.strokeStyle = '#ffd24a'; g.lineWidth = .05; g.beginPath(); g.ellipse(x, y - top + .16, .22, .07, 0, now * 6, now * 6 + 4.5); g.stroke(); }
      if (u.slow > 0) { g.fillStyle = '#9cc04a'; g.beginPath(); g.arc(x + .2, y - top + .25, .05, 0, 7); g.fill(); }
      if (u.loot) Art.obj(g, 'chest', x - .2, y + .1, .3, {});
    }]);
    if (R) {
      for (const m of R.mons) U(m.k, m, '#6fce6a');
      for (const h of R.heroes) U(h.k, h, '#ff6a50');
      if (!R.king.dead) U('king', R.king, '#ffd24a');
    } else {
      for (const m of S.mons) { const x = m.home % W, y = m.home / W | 0; list.push([y, () => { g.globalAlpha = m.down ? .35 : 1; Art.unit(g, m.k, x, y - .08, .92, { t: now + m.id, alpha: m.down ? .35 : 1 }); g.globalAlpha = 1; }]); }
      list.push([D.THRONE[1] - 1, () => Art.unit(g, 'king', D.THRONE[0], D.THRONE[1] - 1.08, .92, { t: now })]);
    }
    list.sort((a, b) => a[0] - b[0]); for (const l of list) l[1]();
    if (R) for (const s of R.shots) { if (s.k === 'archer') { const a = Math.atan2(s.v.y - s.y, s.v.x - s.x); g.save(); g.translate(s.x, s.y - .1); g.rotate(a); g.fillStyle = '#f4ead5'; g.fillRect(-.22, -.02, .4, .045); g.restore(); } else Art.flame(g, s.x, s.y, s.k === 'dragon' ? 1.4 : .8, now); }

    // 選択・照準
    const boxAt = (i, col) => { g.strokeStyle = col; g.lineWidth = .08; g.strokeRect(i % W - .46, (i / W | 0) - .46, .92, .92); };
    if (sel != null) { boxAt(sel, '#fff'); const m = Sim.monAt(S, sel), k = S.objs[sel]?.k, r = m ? D.MON[m.k].range > 2 && D.MON[m.k].range : { flame: 1.6, spring: 3, banner: 3 }[k]; if (r) { g.beginPath(); g.arc(sel % W, sel / W | 0, r, 0, 7); g.strokeStyle = '#ffffff90'; g.lineWidth = .05; g.stroke(); } }
    if (hover && ptr.size < 2) {
      const i = tile(hover);
      if (aim) { g.beginPath(); g.arc(hover.x, hover.y, D.SPELL[aim].r, 0, 7); g.fillStyle = '#ff5a3c40'; g.fill(); g.strokeStyle = '#ff5a3c'; g.lineWidth = .06; g.stroke(); }
      else if (build && i >= 0) {
        if (def(tool) && !Sim.spotErr(S, i)) { g.globalAlpha = .55; if (D.MON[tool]) Art.unit(g, tool, i % W, (i / W | 0) - .08, .92, { t: 1, alpha: .55 }); else Art.obj(g, tool, i % W, i / W | 0, .96, { t: now }); g.globalAlpha = 1; }
        boxAt(i, def(tool) && Sim.spotErr(S, i) ? '#ff5a3c' : '#ffffffa0');
      }
    }
    // エフェクト
    rings = rings.filter(r => now - r.t < r.life);
    for (const r of rings) {
      const q = (now - r.t) / r.life; g.globalAlpha = 1 - q;
      if (r.claw) { g.strokeStyle = '#ff5a3c'; g.lineWidth = .09; for (const d of [-.16, 0, .16]) { g.beginPath(); g.moveTo(r.x + d + .2, r.y - .4); g.quadraticCurveTo(r.x + d + .1, r.y, r.x + d - .2, r.y - .4 + .8 * Math.min(1, q * 3)); g.stroke(); } }
      else { g.beginPath(); g.arc(r.x, r.y, r.r * (.4 + .6 * Math.sqrt(q)), 0, 7); g.strokeStyle = r.col; g.lineWidth = .1; g.stroke(); if (r.fill) { g.globalAlpha *= .4; g.fillStyle = r.col; g.fill(); } }
    }
    g.globalAlpha = 1; parts = parts.filter(p => now - p.t < p.life);
    for (const p of parts) { const q = now - p.t; g.globalAlpha = 1 - q / p.life; g.fillStyle = p.col; g.fillRect(p.x + p.vx * q - p.r / 2, p.y + p.vy * q + 3 * q * q - p.r / 2, p.r, p.r); }
    g.globalAlpha = 1; texts = texts.filter(t => now - t.t < .8);
    // Safari は 1px 未満のフォントを正しく描けないので画面座標で文字を描く
    g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#1a0d12';
    for (const t of texts) { const q = (now - t.t) / .8, fs = Math.max(11 * dpr, z * (t.big ? .4 : .32)), x = (t.x + .5) * z + ox, y = (t.y + .5 - q * .7) * z + oy; g.globalAlpha = Math.min(1, 2 - q * 2); g.font = `800 ${fs}px "M PLUS Rounded 1c",sans-serif`; g.lineWidth = fs * .25; g.strokeText(t.s, x, y); g.fillStyle = t.col; g.fillText(t.s, x, y); }
    g.globalAlpha = 1;
  }
  // タイトル画面の一枚絵
  function poster() {
    const w = cv.width, h = cv.height, wide = w > h, kx = wide ? w * .72 : w * .5, ks = wide ? Math.min(h * .62, w * .4) : Math.min(w * .72, h * .36), fy = wide ? h * .8 : h * .47;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7c1424'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(kx, fy - ks * .5, 0, kx, fy - ks * .5, Math.max(w, h) * .62); gr.addColorStop(0, '#f0713a'); gr.addColorStop(.35, '#b32a2c'); gr.addColorStop(1, '#4c0d1b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // 鍾乳石と床
    g.fillStyle = '#2b0f18'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 14; i++) { const x = w * i / 14; g.lineTo(x, h * (.04 + .1 * Math.abs(Math.sin(i * 2.7)))); g.lineTo(x + w / 28, h * .03); } g.lineTo(w, 0); g.fill();
    g.fillStyle = '#3a1720'; g.fillRect(0, fy, w, h); g.fillStyle = '#4d222b';
    for (let r = 0; r < 7; r++) for (let q = -1; q < 13; q++) { const rh = h * .035 * (1 + r * .25), y = fy + h * .012 + r * rh * 1.05, bw = w / 11; g.fillRect(q * bw + (r % 2) * bw / 2, y, bw - 4 * dpr, rh - 4 * dpr); }
    Art.throne(g, kx, fy - ks * .2, ks * .98, now, 1, .45);
    Art.unit(g, 'king', kx, fy - ks * .1, ks * .72, { t: now, ow: .5 });
    const m = ['orc', 'slime', 'skeleton', 'goblin', 'dragon'], s = ks * .3;
    m.forEach((k, i) => { const p = [[-.62, .1], [-.38, .2], [.36, .2], [.6, .1], [-.6, -.62]][i]; Art.unit(g, k, kx + ks * p[0] * (wide ? 1 : .88), fy + ks * p[1] - s * .3, s * (k === 'dragon' ? .8 : 1), { t: now + i, face: p[0] > 0 ? -1 : 1, noShadow: k === 'dragon', ow: .7 }); });
    for (const x of wide ? [.47, .96] : [.08, .92]) Art.torch(g, w * x, fy - ks * .5, ks * .3, now + x);
    if (!wide) { const q = g.createLinearGradient(0, h * .5, 0, h * .66); q.addColorStop(0, '#2b0f1800'); q.addColorStop(1, '#2b0f18'); g.fillStyle = q; g.fillRect(0, h * .5, w, h); }
  }

  // ---------- ループ ----------
  let last = performance.now(), acc = 0, tick = 0; const DT = 1 / 60;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, Math.max(0, (ts - last) / 1000)); last = ts; now += dt; shake = Math.max(0, shake - dt);
    if (!S) return poster();
    if (S.phase === 'battle' && !paused && modal.hidden) {
      acc += dt * speed; while (acc >= DT && S.phase === 'battle') { steer(); Sim.step(S, DT); acc -= DT; }
      if ((tick += dt) > .12) { tick = 0; hud(); live(); }
    }
    if (S.fx.length) effects();
    scene();
  }
  ready = true; new ResizeObserver(resize).observe(cv);
  icons($('hud')); title();
  // 公開ページの更新時に、準備中の状態を引き継ぐ
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: S ? saved : null })); hot?.ready?.(d => { const s = d?.save && Sim.load(d.save); if (s && !S) enter(s); });
  requestAnimationFrame(frame);
  window.__game = { get S() { return S; }, cam }; // テスト用
})();
