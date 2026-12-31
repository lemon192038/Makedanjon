// 画面・入力・描画ループ。ゲームの規則は sim.js にだけ書く。
(() => {
  const D = DATA, { W, H, at, T } = Sim, $ = id => document.getElementById(id), KEY = 'maou.save.v2', OLD = 'maou.save.v1', DAWN = 'maou.dawn.v2', TUTK = 'maou.tut.v2', DONE = 'maou.tut.done';
  const cv = $('cv'), g = cv.getContext('2d'), panel = $('panel'), modal = $('modal'), mini = $('mini'), mg = mini.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // sel: { t: 'obj'|'mon'|'ent'|'king', id }
  let S = null, tool = 'look', tab = 'work', sel = null, moving = null, aim = null, speed = 1, paused = false;
  let hover = null, parts = [], texts = [], rings = [], shake = 0, now = 0, saved = null, ready = false;
  let touchUI = matchMedia('(any-pointer: coarse)').matches; const stick = { x: 0, y: 0, on: false }; let chase = false, atkOn = false; // chase: カメラが魔王を追っているか
  const cam = { x: 0, y: 0, z: 34 }; let vw = 1, vh = 1, dpr = 1;

  // ---------- 保存 ----------
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del = k => { try { localStorage.removeItem(k); } catch {} };
  saved = get(KEY); if (saved && !Sim.load(saved)) saved = null; if (!saved) { const o = get(OLD); if (o && Sim.load(o)) saved = o; }
  let dawnSave = get(DAWN); if (dawnSave && !Sim.load(dawnSave)) dawnSave = null;
  let tutSave = get(TUTK), tutDone = !!get(DONE); if (tutSave && !Sim.load(tutSave)?.tut) tutSave = null;
  // チュートリアルと自由世界の記録は別々に持つ
  const persist = () => { if (S?.tut) { if (S.tut.n < D.TUT.length) set(TUTK, tutSave = Sim.save(S)); return; } if (S && !S.over) { saved = Sim.save(S); set(KEY, saved); del(OLD); } };
  const wipe = () => { saved = dawnSave = null; del(KEY); del(DAWN); };
  addEventListener('pagehide', () => persist());

  // ---------- 小物 ----------
  let tt; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };
  let bt; const banner = m => { $('banner').textContent = m; $('banner').classList.add('on'); clearTimeout(bt); bt = setTimeout(() => $('banner').classList.remove('on'), 1900); };
  const icons = root => root.querySelectorAll('canvas[data-i]').forEach(c => Art.icon(c, c.dataset.i, +c.dataset.s || 28));
  const ic = (k, s = 44) => `<canvas data-i="${k}" data-s="${s}"></canvas>`;
  const def = k => D.MON[k] || D.OBJ[k], text = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
  const act = e => { if (e) { toast(e); Sound.play('err'); return false; } draw(); return true; };

  // ---------- パネル ----------
  const WORK = [['look', '魔王を動かす・調べる', '', '床をクリックで魔王が移動。魔物・設備・門をタップで詳細。'], ['dig', '掘る', D.DIG + 'G', '1マスごとの費用。なぞった場所をインプが掘る。もう一度なぞると取り消し。'], ['fill', '埋める', D.FILL + 'G', '通路を岩に戻す。道をふさぐと敵は壁を掘り始める。'], ['imp', 'インプを雇う', '', '掘る手を増やす。12体まで。']];
  const TABS = { work: '工事', trap: '罠', room: '施設', mon: '魔物', info: '情勢' };
  const lookText = () => touchUI ? '左下のスティックで魔王が移動。魔物・設備・門をタップで詳細。' : WORK[0][3];
  let html = '', touching = false, shut = false; // shut: 建設パネルを閉じているか
  let sub = null; // 魔物タブから開く小画面(探検・志願者・贈り物・合体)
  function fold(v) { shut = v; draw(true); }
  function draw(force) {
    if (!S) return; hud(); guide(); if (touching && !force) return;
    const u = sel?.t === 'mon' ? S.units.find(q => q.id === sel.id) : null; if (sel?.t === 'mon' && !u || sel?.t === 'obj' && !S.objs[sel.id]) { sel = moving = null; }
    $('app').classList.toggle('shut', shut && !sel); $('popen').hidden = !shut || !!sel; $('tooloff').hidden = !shut || !!sel || tool === 'look';
    const h = `<div class="tabs" role="tablist">${Object.entries(TABS).map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k && !sel}">${n}</button>`).join('')}<button data-act="shut" aria-label="パネルを閉じる">×</button></div>` + (subOn(u) ? subview(u) : sel ? info(u) : tab === 'info' ? situation() : cards());
    if (h !== html || !panel.firstChild) {
      const o = panel.querySelector('.cards'), sc = o && [o.scrollTop, o.scrollLeft, o.dataset.t]; html = h; panel.innerHTML = h; icons(panel);
      const n = panel.querySelector('.cards'); if (n && sc && sc[2] === n.dataset.t) { n.scrollTop = sc[0]; n.scrollLeft = sc[1]; }
    }
    live(); if (S.tut) guide();
  }
  function hud() {
    text('day', S.day + '日目'); text('gold', S.gold.toLocaleString()); text('mana', `${Math.floor(S.mana)}/${Sim.manaMax(S)}`); text('cap', `${Sim.capUsed(S)}/${Sim.cap(S)}`);
    const m = Sim.coreMax(S), c = Math.ceil(S.core); $('coreBar').style.width = Math.min(100, c / m * 100) + '%'; text('coreTxt', String(c)); text('dTxt', `危険度${Math.floor(S.danger)} ${Sim.tier(S)[1]}`); $('dBar').style.width = Math.min(100, S.danger) + '%';
    text('speed', '×' + speed); text('pause', paused ? '再開' : '停止'); $('power').hidden = !S.pend; text('power', `力を得る ${S.pend}`);
  }
  let fam = 'goblin';
  // 特性を短い札で示す
  const traits = d => [d.range > 2 && '遠距離', d.aoe && '範囲攻撃', d.dot && (d.shot === 'dark' ? '呪詛' : /slime|spider/.test(d.fam) && !/magma/.test(d.desc) && !d.desc.includes('灼') ? '毒' : '炎上'), d.slow && '鈍足付与', d.stun && 'ひるませ', d.leech && '吸血', d.revive && '蘇生', d.regen && '再生', d.aura && `周囲の味方の攻撃+${Math.round(d.aura.atk * 100)}%`, d.heal && '味方を回復', d.call && `${D.MON[d.call.k].name}を${d.call.n}体召喚`, d.split && `倒れると${d.split.n}体に分裂`].filter(Boolean);
  const lvText = k => D.MON[k] ? `魔王Lv${Sim.needLv(S, k)}` : `Lv${D.OBJ[k].lv}`;
  const digSum = () => { let n = 0, c = 0; for (const i in S.jobs) if (S.jobs[i] === 'dig') { n++; c += Sim.digCost(S, +i); } return n ? `【指示中 ${n}マス ${c}G】` : ''; };
  function cards() {
    const list = tab === 'work' ? WORK.map(([k, n, c, d]) => ({ k, n, d: k === 'look' ? lookText() : d + (k === 'dig' ? digSum() : ''), c: k === 'imp' ? Sim.price(S, k) + 'G' : c, poor: k === 'imp' && S.gold < Sim.price(S, k) }))
      : Object.entries(tab === 'mon' ? D.MON : D.OBJ).filter(([, d]) => tab === 'mon' ? d.fam === fam : d.tab === tab).map(([k, d]) => ({ k, n: d.name + (d.cap > 1 ? ` (枠${d.cap})` : ''), c: Sim.price(S, k) + 'G', d: d.desc, lock: !Sim.unlocked(S, k), poor: S.gold < Sim.price(S, k) }));
    const all = tab === 'mon' ? `<button class="card" data-act="rally">${ic('banner')}<b>${S.units.some(u => u.follow) ? '全軍を持ち場へ戻す' : '全軍を魔王に随伴'}</b><em></em><small>魔王について行き、天然ダンジョンの攻略や出撃に使う。</small></button>` + (S.tut ? '' : `<button class="card" data-act="open" data-k="guest">${ic('guest')}<b>志願者</b><em>${S.guests.length ? S.guests.length + '名' : ''}</em><small>城の魔力${Sim.charm(S)}に惹かれて来た魔物を迎える。</small></button><button class="card" data-act="open" data-k="trip">${ic('trip')}<b>探検に出す</b><em>${S.trips.length ? `${S.trips.length}隊` : ''}</em><small>金と贈り物を持ち帰る。</small></button>`) : '';
    const fams = tab === 'mon' ? `<div class="fams" role="tablist" aria-label="魔物の系統">${Object.entries(D.KIN).map(([k, f]) => `<button role="tab" data-fam="${k}" aria-selected="${k === fam}">${ic(f.list[0][0], 30)}<span>${f.name}</span></button>`).join('')}</div>` : '';
    return fams + `<div class="cards" data-t="${tab}${tab === 'mon' ? fam : ''}">${all}` + list.map(q => `<button class="card${tool === q.k ? ' on' : ''}${q.poor ? ' poor' : ''}" data-tool="${q.k}" ${q.lock ? 'disabled' : ''}>${ic(q.k)}<b>${q.n}</b><em>${q.lock ? lvText(q.k) : q.c}</em><small>${q.d}</small></button>`).join('') + '</div>';
  }
  const subOn = u => { if (sub?.id && !(u && u.id === sub.id && u.side === 'mine')) sub = null; return sub && (sub.id || !sel && tab === 'mon'); };
  const mline = u => `${D.MON[u.k].name}${u.plus ? '+' + u.plus : ''} Lv${u.lv}`;
  function subview(u) {
    const top = (t, p) => `<div class="sect lead"><h3>${t}</h3><p>${p}</p><div class="row">${btn('back', sub.k ? '行き先を選び直す' : '戻る')}</div></div>`; let h = '';
    if (sub.t === 'guest') {
      h = top('志願者', `城の魔力 ${Sim.charm(S)}。「施設」の調度を違う種類どうし近くに並べると魔力が増し、志願者が早く、強くなる。`) + (S.guests.map((g, i) => `<div class="sect cap">${ic(g.k, 44)}<b>${D.MON[g.k].name} Lv${g.lv}</b><p>枠${D.MON[g.k].cap}　あと${Math.ceil(g.t / 10) * 10}秒で帰る</p><div class="row">${btn('hire', g.fee ? `迎える ${g.fee}G` : '迎える(無料)', 'primary', `data-n="${i}"`)}</div></div>`).join('') || `<div class="sect"><p>${Sim.charm(S) ? 'いまは誰も来ていない。しばらく待とう。' : '燭台やガーゴイル像を置くと、魔物が志願してくる。'}</p></div>`);
    } else if (sub.t === 'gift') {
      const f = Sim.favOf(u), left = Sim.fedLeft(S, u); h = top(`${mline(u)}に贈る`, `なつき度 ${u.love || 0}/100(体力と攻撃 +${Math.round((u.love || 0) * .2)}%)<br>好物は${D.GIFT[f].name}。今日はあと${left}回。`) + Object.entries(D.GIFT).sort((a, b) => (b[0] === f) - (a[0] === f)).map(([k, d]) => `<button class="card" data-act="give" data-k="${k}" ${left ? '' : 'disabled'}>${ic(k)}<b>${d.name}${k === f ? ' ★好物' : ''}</b><em>${S.bag[k] ? `所持${S.bag[k]}` : d.cost + 'G'}</em><small>経験+${k === f ? 28 : 14}　なつき+${k === f ? 12 : 6}</small></button>`).join('');
    } else if (sub.t === 'fuse') {
      const v = sub.m && S.units.find(q => q.id === sub.m); if (v) { const p = Sim.fusePlan(S, u.id, v.id); h = `<div class="sect lead"><h3>${mline(u)} と ${mline(v)}</h3>${p.k ? `<p class="evo">${ic(p.k, 52)}<span><b>${D.MON[p.k].name}</b> Lv${p.lv}(枠${D.MON[p.k].cap})<br>${D.MON[p.k].desc}</span></p>` : `<p>${mline(u)}の体力と攻撃が+8%、経験も入る。</p>${p.hint ? `<p><b>両方をLv4以上にすると「${D.MON[p.hint].name}」が生まれる。</b></p>` : ''}`}<p>${p.err || `${mline(v)}は姿を消す。`}</p><div class="row">${btn('dofuse', `合体 ${p.cost}G`, 'primary', p.err ? 'disabled' : '')}${btn('back', '選び直す')}</div></div>`; }
      else h = top(`${mline(u)}の合体相手`, '相性のよい系統なら新種が生まれ、ほかは力を受け継ぐ。相手は姿を消す。') + (Sim.mine(S).filter(q => q !== u && !q.down).map(q => [q, Sim.fusePlan(S, u.id, q.id)]).sort((a, b) => !!b[1].k - !!a[1].k || !!b[1].hint - !!a[1].hint || !!a[1].err - !!b[1].err).slice(0, 24).map(([q, p]) => `<button class="card" data-act="mate" data-n="${q.id}">${ic(q.skin || q.k)}<b>${mline(q)}</b><em>${p.k ? '新種' : ''}</em><small>${p.k ? '→ ' + D.MON[p.k].name : p.hint ? `Lv4どうしで ${D.MON[p.hint].name}` : p.err || '力を受け継ぐ +8%'}</small></button>`).join('') || '<div class="sect"><p>相手になる魔物がいない。</p></div>');
    } else if (!sub.k) {
      h = top('探検', '魔物を外へ送り、金と贈り物を持ち帰らせる。出かけている間、迷宮の守りは薄くなる。') + Object.entries(D.TRIP).map(([k, d]) => { const q = S.trips.find(q => q.k === k), lock = S.king.lv < d.lv; return `<button class="card" data-act="dest" data-k="${k}" ${q || lock ? 'disabled' : ''}>${ic('trip')}<b>${d.name}</b><em>${lock ? `魔王Lv${d.lv}` : q ? `あと${Math.ceil(q.t)}秒` : `目安 戦力${d.need}`}</em><small>${q ? `${q.team.length}体が探検中` : `${d.desc}約${d.gold}G、${d.items.map(i => D.GIFT[i].name).join('・')}`}</small></button>`; }).join('');
    } else {
      const d = D.TRIP[sub.k], all = Sim.tripReady(S).sort((a, b) => Sim.might(b) - Sim.might(a)); sub.ids = sub.ids.filter(i => all.some(q => q.id === i)); const team = all.filter(q => sub.ids.includes(q.id)), od = Math.round(Sim.tripOdds(sub.k, team) * 100);
      h = `<div class="sect lead"><h3>${d.name}</h3><p>成功率 <b>${od}%</b>　${team.length}/5体　${d.t}秒</p><div class="row">${btn('go', '出発', 'primary', team.length ? '' : 'disabled')}${btn('auto', 'おまかせ')}${btn('back', '戻る')}</div></div>` + (all.slice(0, 30).map(q => `<button class="card${sub.ids.includes(q.id) ? ' on' : ''}" data-act="pickm" data-n="${q.id}" aria-pressed="${sub.ids.includes(q.id)}">${ic(q.skin || q.k)}<b>${mline(q)}</b><em>戦力${Math.round(Sim.might(q))}</em><small>${sub.ids.includes(q.id) ? '選択中' : 'タップで加える'}</small></button>`).join('') || '<div class="sect"><p>出かけられる魔物がいない。</p></div>');
    }
    return `<div class="cards" data-t="sub${sub.t}${sub.k || ''}${sub.m || ''}">${h}</div>`;
  }
  function subact(d) { // 小画面のボタン
    const n = +d.n, u = sel?.id;
    switch (d.act) {
      case 'open': sub = { t: d.k, id: ['gift', 'fuse'].includes(d.k) ? u : 0 }; break; case 'back': if (sub.k) sub.k = null; else if (sub.m) sub.m = null; else sub = null; break;
      case 'hire': return act(Sim.hire(S, n)); case 'give': return act(Sim.gift(S, u, d.k)); case 'mate': sub.m = n; break;
      case 'dofuse': { const m = sub.m; sub.m = null; if (act(Sim.fuse(S, u, m))) sub = null; break; }
      case 'dest': sub.k = d.k; sub.ids = []; break; case 'pickm': if (sub.ids.includes(n)) sub.ids = sub.ids.filter(i => i !== n); else if (sub.ids.length < 5) sub.ids.push(n); else toast('1隊は5体まで'); break;
      case 'auto': { sub.ids = []; for (const q of Sim.tripReady(S).filter(q => !q.follow).sort((a, b) => Sim.might(b) - Sim.might(a))) if (sub.ids.length < 5 && Sim.tripOdds(sub.k, S.units.filter(v => sub.ids.includes(v.id))) < 1) sub.ids.push(q.id); break; }
      case 'go': if (act(Sim.sendTrip(S, sub.k, sub.ids))) { sub.k = null; Sound.play('place'); } break;
      default: return false;
    }
    draw(true); return true;
  }
  function situation() {
    const A = Sim.pull(S), R = Sim.rates(S), row = (n, v, m, t) => `<span>${n}</span><i class="bar"><i style="width:${Math.min(100, v / m * 100)}%"></i></i><span>${t}</span>`;
    const inc = S.incoming.map(q => `<p><b>${q.name} ${q.ks.length}名が接近中</b></p>`).join('');
    const gates = S.ents.map((e, n) => e.known ? `<button data-act="ent" data-n="${n}">${['正門', '東の裂け目', '西の裂け目'][S.ents.at(-1) === e ? 0 : e.x > 48 ? 1 : 2]}: ${e.closed ? '閉鎖' : '幅' + e.w}</button>` : '').join('');
    return `<div class="cards" data-t="info"><div class="sect"><h3>来訪者を呼ぶもの</h3><div class="why">${row('危険度', S.danger, 100, S.danger >= 55 ? '軍と英雄' : S.danger >= 15 ? '討伐隊' : '平穏')}${row('宝の噂', A, 200, R.adv ? '冒険者' : '静か')}${row('名声', S.fame, 300, String(Math.floor(S.fame)))}${row('所持金', S.gold, 700, S.gold >= 700 ? '盗賊が狙う' : '目立たない')}</div>${inc}</div>
      <div class="sect"><h3>入口</h3><div class="row">${gates}</div></div>
      <div class="sect"><h3>侵入者への方針</h3><div class="row">${Object.entries(D.POLICY).map(([k, p]) => `<button data-act="pol" data-k="${k}" aria-pressed="${S.policy === k}">${p.name}</button>`).join('')}</div><p>${D.POLICY[S.policy].desc}</p></div>
      <div class="sect"><h3>覇業</h3>${Object.entries(D.GOAL).map(([k, q]) => `<p><b>${q.name}</b> ${S.goals[k] ? `${S.goals[k]}日目に達成` : q.desc + (k === 'under' ? `(${Sim.owned(S).length}/8)` : '')}</p>`).join('')}</div>
      <div class="sect"><h3>できごと</h3><ul class="log">${S.log.map(l => `<li class="${l.hot ? 'hot' : ''}">${l.d}日目 ${l.m}</li>`).join('')}</ul></div></div>`;
  }
  const btn = (a, t, c = '', x = '') => `<button data-act="${a}" class="${c}" ${x}>${t}</button>`;
  function info(u) {
    let k, n, s, b = '';
    if (sel.t === 'king') { k = 'king'; n = `魔王 Lv${S.king.lv}`; const st = Sim.kingStat(S); s = `<p id="ihp"></p><p>攻撃${Math.round(st.atk)}　次のLvまで ${Sim.xpNeed(S.king.lv) - Math.floor(S.king.xp)}</p><p>${Object.entries(S.king.perks).map(([p, v]) => D.PERK[p].name + (v > 1 ? '×' + v : '')).join('、') || (touchUI ? 'スティックで移動する。' : '床をクリックすると移動する。')}</p>`; }
    else if (sel.t === 'ent') {
      const e = S.ents[sel.id]; k = 'door'; n = '入口の門'; s = `<p id="ihp"></p><p>狭いほど一度に入れる人数と来客が減る。閉じれば客は帰り、軍は門を壊しにくる。中の者は閉じ込められる。</p>`;
      const full = e.hp >= Sim.gateMax(e); b = btn('gate', e.closed ? '開く' : '閉鎖する', 'primary') + [1, 2, 3].map(w => btn('width', '幅' + w, '', `data-n="${w}" ${e.w === w ? 'disabled' : ''}`)).join('') + (full && e.lv >= 4 ? '' : btn('fix', full ? `門を強化 ${Sim.gateUp(e)}G` : '門を修理'));
    } else if (u) {
      const d = D.MON[u.k]; k = u.skin || u.k; n = `${u.lead ? '主・' : ''}${d.name}${u.plus ? '+' + u.plus : ''} Lv${u.lv}`; s = `<p id="ihp"></p><p>攻撃${Math.round(u.st.atk)}　防御${u.st.def}　${d.desc}</p>${traits(d).length ? `<p class="tags">${traits(d).map(t => `<span>${t}</span>`).join('')}</p>` : ''}`; if (u.temp) s += `<p>召喚された魔物。まもなく消える。</p>`; else if (u.side === 'mine' && d.up) s += `<p class="evo">${ic(d.up, 40)}<span>次の姿: <b>${D.MON[d.up].name}</b>${D.MON[d.up].cap > d.cap ? ` (枠${D.MON[d.up].cap})` : ''}<br>${u.lv < Sim.evoLv(u) ? `Lv${Sim.evoLv(u)}で進化できる` : 'いま進化できる'}</span></p>`;
      if (u.side === 'wild') { s += `<p>${u.cow ? '<b>弱っている。今なら従えられる。</b>' : '野生の魔物。体力35%以下まで弱らせると隷属させられる。生かしておけば侵入者とも戦う。'}</p>`; if (u.cow) b = btn('tame', `隷属 魔素${Sim.tameCost(u)}`, 'primary') + btn('doom', 'とどめを刺す'); }
      else if (!u.temp) b = (S.tut || u.down ? '' : btn('open', '贈る', '', 'data-k="gift"') + btn('open', '合体', '', 'data-k="fuse"')) + (d.up && !u.down && u.lv >= Sim.evoLv(u) ? btn('evolve', `進化 ${Sim.evoCost(u)}G`, 'primary') : '') + (u.down ? '' : btn('move', moving ? '移動先をタップ' : '持ち場を変える', 'primary') + btn('follow', u.follow ? '持ち場へ戻す' : '魔王に随伴')) + btn('sell', `解雇 +${Sim.refund(S, { paid: u.paid || 0, born: u.born })}G`);
    } else {
      const o = S.objs[sel.id], d = D.OBJ[o.k], p = Sim.objPower(o); k = o.k; n = o.k === 'chest' ? D.CHEST.name[o.lv - 1] : d.name; if (d.tab !== 'wild' && o.k !== 'chest') n += ` Lv${o.lv}`;
      s = `<p>${d.dmg ? `威力${Math.round(d.dmg * p * (1 + .18 * Sim.perk(S, 'trap')))}${o.k === 'swamp' ? '/秒' : ''}。` : ''}${d.desc}</p>`; if (o.k === 'door') s += '<p id="ihp"></p>';
      if (o.k === 'chest') s += `<p>中身 ${D.CHEST.loot[o.lv - 1]}G　集客力 ${D.CHEST.pull[o.lv - 1]}</p>`; if (d.charm) s += `<p>この場所での魔力 +${Math.round(Sim.charmOf(S, sel.id))}　城全体 ${Sim.charm(S)}</p>`; if (o.k === 'grave') s += `<p>亡骸 ${S.corpses}/5</p>`;
      if (o.k === 'den') { const l = S.lairs[o.lair]; n = l.name; s = `<p>${l.state === 'owned' ? 'あなたの支配下。時とともに魔物が生まれる。' : '主を隷属させるか倒せば巣が手に入る。残しておけば、迷い込んだ冒険者と戦わせることもできる。'}</p>`; }
      if (o.k === 'prison') s += S.prisoners.length ? S.prisoners.map((q, i) => `<div class="cap">${ic(q.k, 38)}<b>${D.HERO[q.k].name}</b><div class="row">${btn('ransom', '身代金', '', `data-n="${i}"`)}${btn('corrupt', `堕とす 魔素${Sim.corruptCost(S)}`, '', `data-n="${i}"`)}</div></div>`).join('') : `<p>捕虜はいない。${S.policy !== 'capture' ? '「情勢」で方針を捕獲にしよう。' : ''}</p>`;
      if (d.tab !== 'wild') b = (o.lv < 3 ? btn('up', `${o.k === 'chest' ? '豪華にする' : '強化'} ${Sim.upCost(o)}G`, 'primary') : '') + btn('sell', `売却 +${Sim.refund(S, o)}G`);
    }
    return `<div class="info">${ic(k, 64)}<h2>${n}</h2>${s}<div class="row">${b}${btn('close', '閉じる')}</div></div>`;
  }
  function live() {
    const e = $('ihp'); if (e && sel) { const q = sel.t === 'king' ? S.king : sel.t === 'mon' ? S.units.find(u => u.id === sel.id) : sel.t === 'ent' ? { hp: S.ents[sel.id].hp, max: Sim.gateMax(S.ents[sel.id]) } : { hp: S.objs[sel.id]?.hp, max: D.OBJ.door.hp * Sim.objPower(S.objs[sel.id] || { lv: 1 }) }; if (q) text('ihp', q.dead ? `復活まで${Math.ceil(q.dead)}秒` : q.down ? `蘇生まで${Math.ceil(q.down)}秒(${Sim.reviveCost(q)}G)` : `${sel.t === 'ent' || sel.t === 'obj' ? '耐久' : '体力'} ${Math.ceil(q.hp)}/${Math.round(q.max)}`); }
    $('atk').className = S.king.dead ? 'off' : atkOn ? 'on' : '';
    for (const b of $('spells').children) { const k = b.dataset.spell, d = D.SPELL[k]; b.lastElementChild.style.height = (S.cds[k] || 0) / d.cd * 100 + '%'; b.style.opacity = S.mana < d.mana || (S.king.dead && k !== 'eye') ? .5 : 1; b.classList.toggle('on', aim === k); }
  }
  // 次に押す場所を光らせる
  function mark(s) {
    const on = s && ((s.tool && !shut && panel.querySelector(`[data-tool=${s.tool}]`)) || (s.hit && document.querySelector(s.hit)) || (s.tab && (shut ? $('popen') : panel.querySelector(`[data-tab=${s.tab}]`))));
    for (const e of document.querySelectorAll('.mark')) if (e !== on) e.classList.remove('mark'); on?.classList.add('mark');
  }
  // 手引き。実際の状態を見て次の一手を示す。
  function guide() {
    if (S.tut) { const s = D.TUT[S.tut.n]; text('guide', moving ? '新しい持ち場の床をタップ' : s ? `${S.tut.n + 1}/${D.TUT.length}　${s.text.replace('{move}', touchUI ? '左下のスティック' : '床のクリックか矢印キー').replace('{atk}', touchUI ? '右下の「攻撃」ボタン' : '「攻撃」ボタンかJキー')}` : 'チュートリアル完了'); $('guide').hidden = false; return mark(s); }
    let t = ''; const has = k => Object.values(S.objs).some(o => o.k === k && o.paid);
    if (moving) t = '新しい持ち場の床をタップ'; else if (aim) t = `${D.SPELL[aim].name}: 狙う場所をタップ`;
    else if (tool === 'dig' && digSum()) t = '掘る' + digSum();
    else if (tutDone) t = ''; // 学び終えた人には出さない
    else if (S.day < 6 && !S.stats.dug && !Object.keys(S.jobs).length) t = '「工事」の「掘る」を選び、金色の鉱脈まで岩をなぞろう。インプが掘ってくれる';
    else if (S.day < 6 && S.stats.dug && !Object.values(S.objs).some(o => o.paid && D.OBJ[o.k].tab === 'trap')) t = '玉座までの道に「罠」を置いて、最初の来客に備えよう';
    else if (S.day < 6 && !Sim.mine(S).length) t = '「魔物」を雇って道を守らせよう';
    else if (S.day < 9 && !has('chest')) t = '「施設」の宝箱を置くと冒険者が集まる。豪華にするほど大勢来る';
    else if (S.day < 14 && S.lairs.every(l => l.state === 'hidden')) t = '地図の「？」は天然ダンジョンの気配。道をつないでみよう';
    else if (S.lairs.some(l => l.state === 'wild') && !S.stats.tamed) t = '野生の魔物は弱らせてタップすると隷属できる。全軍を随伴させて攻めよう';
    text('guide', t); $('guide').hidden = !t;
  }
  function pickTool(k) { if (k === 'imp') return act(Sim.hireImp(S)); tool = tool === k ? 'look' : k; aim = sel = moving = null; draw(true); }
  panel.addEventListener('pointerdown', () => touching = true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => touching = false, 60));
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S) return; const d = b.dataset, i = sel?.id, en = S.ents[i]; touching = false;
    if (d.act && (sub || d.act === 'open') && d.act !== 'shut' && subact(d) !== false) return;
    if (d.tab) { sub = null; tab = d.tab; shut = false; sel = moving = null; if (tab === 'info' || (tab === 'work' ? !['look', 'dig', 'fill'].includes(tool) : (D.MON[tool] ? 'mon' : D.OBJ[tool]?.tab) !== tab)) tool = 'look'; return draw(true); }
    if (d.fam) { fam = d.fam; if (D.MON[tool]) tool = 'look'; return draw(true); }
    if (d.tool) return pickTool(d.tool);
    const u = sel?.t === 'mon' && S.units.find(q => q.id === i);
    switch (d.act) {
      case 'shut': sel = moving = null; fold(true); break; case 'close': sel = moving = null; draw(); break; case 'move': moving = moving ? null : i; draw(); break;
      case 'follow': u.follow = u.follow ? 0 : 1; draw(); break; case 'rally': { const on = !S.units.some(q => q.follow); Sim.rally(S, on); toast(on ? '全軍が魔王に従う' : '全軍が持ち場へ戻る'); draw(); break; }
      case 'up': act(Sim.upgrade(S, i)); break; case 'sell': act(u ? Sim.sellMon(S, i) : Sim.sellObj(S, i)); break;
      case 'tame': act(Sim.tame(S, i)); break; case 'evolve': act(Sim.evolve(S, i)); break; case 'doom': act(Sim.doom(S, i)); break; case 'ransom': act(Sim.ransom(S, +d.n)); break; case 'corrupt': act(Sim.corrupt(S, +d.n)); break;
      case 'ent': sel = { t: 'ent', id: +d.n }; look(S.ents[+d.n].x, 4); draw(); break; case 'gate': act(Sim.setGate(S, en, !en.closed)); break; case 'width': act(Sim.setWidth(S, en, +d.n)); break; case 'fix': act(Sim.fixGate(S, en)); break;
      case 'pol': S.policy = d.k; draw(); break;
    }
  });
  $('spells').innerHTML = Object.entries(D.SPELL).map(([k, d]) => `<button data-spell="${k}" title="${d.desc}" aria-label="${d.name} ${d.desc}">${ic(k, 30)}<span>${d.name.slice(-2)} ${d.mana}</span><i></i></button>`).join('');
  $('spells').onclick = e => { const b = e.target.closest('button'); if (b) spell(b.dataset.spell); };
  function spell(k) { if (!S || !modal.hidden) return; if (!D.SPELL[k].aim) return castAt(k, 0, 0); aim = aim === k ? null : k; if (aim) { moving = null; toast(`${D.SPELL[k].name}: ${D.SPELL[k].desc}`); } draw(); }
  function castAt(k, x, y) { aim = null; act(Sim.cast(S, k, x, y)); live(); }

  // ---------- ダイアログ(開いている間は時間が止まる) ----------
  let onModal = null;
  function open(h, fn, cls = '') { modal.className = cls; modal.innerHTML = h; modal.hidden = false; onModal = fn; icons(modal); }
  const close = () => { modal.hidden = true; modal.innerHTML = ''; onModal = null; };
  modal.addEventListener('click', e => { const b = e.target.closest('button'); if (b && onModal) onModal(b.dataset.a, b); });
  function title() {
    persist(); S = null; $('app').style.visibility = 'hidden'; cv.style.cssText = 'visibility:visible;position:fixed;z-index:4'; resize();
    const old = saved && JSON.parse(saved);
    open(`<div class="hero"><h1>魔王の<br>ダンジョン工房</h1><p>道は一本、魔王がひとり。地の底を掘り広げ、眠る魔物を従え、欲と復讐に駆られた人間たちを迎えよう。</p>
      <div class="row">${old ? `<button class="primary" data-a="cont">${old.v === 1 ? '力を継いで自由世界へ' : `自由世界のつづき (${old.day}日目)`}</button>` : ''}<button class="${!old && tutDone ? 'primary' : ''}" data-a="new">${old ? '自由世界を最初から' : '自由世界をはじめる'}</button></div>
      <div class="row"><button class="${!old && !tutDone ? 'primary' : ''}" data-a="tut">チュートリアル${tutSave ? 'のつづき' : ''}</button><button data-a="help">遊び方</button></div></div>`,
      (a, b) => {
        if (a === 'tut') { enter(tutSave ? Sim.load(tutSave) : Sim.create('easy', 7, true)); persist(); }
        if (a === 'help') help(title); if (a === 'cont') { enter(Sim.load(saved)); persist(); }
        if (a === 'new') { if (saved && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '記録を消して始める'; return; } freeWorld(); }
      }, 'title');
  }
  function enter(s) { close(); mark(null); dropStick(); atkId = null; swing(false); S = s; sel = moving = aim = null; tool = 'look'; tab = 'work'; paused = false; speed = 1; chunks.clear(); S.dirty.length = 0; parts = []; texts = []; rings = []; html = ''; $('app').style.visibility = ''; cv.style.cssText = ''; draw(true); resize(); cam.z = vw < 600 ? 30 : 38; look(D.THRONE[0], 9); miniStale = true; if (S.over) over(); }
  function freeWorld() { wipe(); enter(Sim.create('normal')); persist(); }
  function tutorialEnd(skip) {
    tutDone = true; set(DONE, '1'); tutSave = null; del(TUTK); mark(null); if (!skip) Sound.play('win'); const old = saved && JSON.parse(saved);
    open(`<div class="sheet">${ic('king', 110)}<h2>${skip ? 'チュートリアルを終える' : '支度は整った'}</h2><p>ここから先は自由世界。広大な地下に、決まった順番も期限もない。来訪者はあなたの振る舞いに応じてやって来る。</p><div class="row">${old ? `<button class="primary" data-a="cont">自由世界のつづき (${old.day}日目)</button>` : '<button class="primary" data-a="new">自由世界をはじめる</button>'}<button data-a="title">タイトルへ</button></div></div>`,
      a => { S = null; if (a === 'cont') { enter(Sim.load(saved)); persist(); } else if (a === 'new') freeWorld(); else title(); });
  }
  function help(back) {
    open(`<div class="sheet"><h2>遊び方</h2><ul><li><b>時間は流れ続ける。</b>「停止」中も建築と指示はできる。</li><li><b>掘る</b>: なぞった岩をインプが掘る。1マス${D.DIG}G。鉱脈は金、青い結晶は魔素、赤い宝石は大金になる。</li><li><b>来訪者</b>: 殺すほど危険度が上がり、討伐隊、王国軍、英雄が来る。豪華な宝箱と名声は冒険者を呼ぶ。金を貯めこむと盗賊が、平穏なら商人が来る。</li><li><b>魔素</b>: 侵入者が迷宮にいるだけで湧く。すぐ倒さず歩かせるのも手だ。</li><li><b>入口</b>: 門をタップして幅を変えるか閉鎖する。</li><li><b>逃走</b>: 弱った敵は入口へ逃げるか転移する。呪縛陣と封魔柱で防げる。</li><li><b>天然ダンジョン</b>: 魔物を弱らせて隷属させるか、生かしたまま冒険者とぶつけるか。主を従えれば巣が手に入る。</li><li><b>魔物の系統</b>: 10系統60種。育てた魔物をタップして「進化」させると、同じ系統の上位種になる。野生にも上位種が混じる。</li><li><b>城の魔力</b>: 燭台やガーゴイル像などの調度を飾ると魔物が志願してくる。違う種類を近くに並べるほど効果が高い。</li><li><b>贈り物・合体・探検</b>: 好物を贈ると強く育ち、2体を合体させると新種が生まれることもある。留守番の魔物は探検に出して稼ごう。</li><li><b>敗北</b>: 玉座の魔王核が壊れると終わり。覇業は4つあり、どの道を目指してもいい。</li><li><b>移動</b>: 左下のスティックで魔王が動く。マウスなら床をクリック。</li><li><b>攻撃</b>: 右下の「攻撃」ボタンで、向いている方向をなぎ払う。押し続けると連続で攻撃する。キーボードはJキー(マウスの方を向く)。</li><li><b>建設パネル</b>: 右上の×で閉じ、「建設」ボタンで開く。</li><li><b>地図</b>: 1本指のドラッグ、2本指、または右上の全体図で動かす。キーボードは矢印/WASDで魔王、1〜5で魔法、スペースで停止。</li></ul><div class="row"><button class="primary" data-a="ok">わかった</button></div></div>`, () => { close(); back?.(); });
  }
  function menu() {
    if (!S) return; persist();
    open(`<div class="sheet"><h2>メニュー</h2><p>このブラウザに自動で保存される。${S.tut ? 'チュートリアルの記録は自由世界とは別。' : ''}</p><div class="row"><button class="primary" data-a="back">ゲームに戻る</button><button data-a="help">遊び方</button><button data-a="snd">効果音: ${Sound.on ? 'オン' : 'オフ'}</button>${S.tut ? '<button data-a="skip">チュートリアルを終える</button>' : dawnSave ? '<button data-a="dawn">今朝に戻る</button>' : ''}<button data-a="title">タイトルへ</button></div></div>`, (a, b) => {
      if (a === 'snd') { Sound.toggle(); b.textContent = '効果音: ' + (Sound.on ? 'オン' : 'オフ'); }
      if (a === 'back') { close(); draw(); } if (a === 'help') help(menu); if (a === 'title') title(); if (a === 'skip') tutorialEnd(true);
      if (a === 'dawn') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '本当に戻る'; return; } enter(Sim.load(dawnSave)); persist(); }
    });
  }
  function levelUp() {
    if (!S?.pend) return;
    open(`<div class="sheet"><h2>魔王の力が増した</h2><p>ひとつ選ぼう。${S.pend > 1 ? `（あと${S.pend}回）` : ''}</p><div class="perks">${Sim.perkChoices(S).map(k => `<button data-a="${k}"><strong>${D.PERK[k].name}</strong><span>${D.PERK[k].desc}</span><span>${Sim.perk(S, k) ? '現在 Lv' + Sim.perk(S, k) : '新しい力'}</span></button>`).join('')}</div></div>`,
      a => { Sim.choosePerk(S, a); Sound.play('level'); persist(); if (S.pend) levelUp(); else { close(); draw(); } });
  }
  const tally = () => `<dl><dt>生き延びた日数</dt><dd>${S.day}日</dd><dt>倒した侵入者</dt><dd>${S.stats.kills}人</dd><dt>逃げ帰った者</dt><dd>${S.stats.escaped}人</dd><dt>捕らえた者</dt><dd>${S.stats.captured}人</dd><dt>隷属させた魔物</dt><dd>${S.stats.tamed}体</dd><dt>支配した巣</dt><dd>${Sim.owned(S).length}/8</dd></dl>`;
  function goalDone(k) { Sound.play('win'); open(`<div class="sheet">${ic('king', 120)}<h2>${D.GOAL[k].name}</h2><p>覇業を成し遂げた。魔王の物語はまだ続く。</p>${tally()}<div class="row"><button class="primary" data-a="go">治世を続ける</button></div></div>`, () => { close(); draw(); }); }
  function over() {
    open(`<div class="sheet"><h2>魔王核、崩壊</h2><p>${S.day}日目、ダンジョンは陥落した。</p>${tally()}<div class="row">${dawnSave ? '<button class="primary" data-a="retry">今朝からやり直す</button>' : ''}<button data-a="new">最初から挑む</button><button data-a="title">タイトルへ</button></div></div>`,
      a => { if (a === 'retry') { enter(Sim.load(dawnSave)); persist(); } if (a === 'new') freeWorld(); if (a === 'title') { if (dawnSave) saved = dawnSave; title(); } });
  }

  // ---------- カメラ ----------
  const minZ = () => Math.max(9, Math.min(vw / W, vh / H)), clampZ = z => Math.max(minZ(), Math.min(90, z));
  function clampCam() { cam.z = clampZ(cam.z); const w = W * cam.z, h = H * cam.z, m = 80; cam.x = w <= vw ? (vw - w) / 2 : Math.min(m, Math.max(vw - w - m, cam.x)); cam.y = h <= vh ? (vh - h) / 2 : Math.min(m, Math.max(vh - h - m, cam.y)); }
  function zoom(f, px = vw / 2, py = vh / 2) { const z = clampZ(cam.z * f); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; clampCam(); }
  function look(x, y) { chase = false; cam.x = vw / 2 - (x + .5) * cam.z; cam.y = vh / 2 - (y + .5) * cam.z; clampCam(); }
  function resize() {
    const r = cv.getBoundingClientRect(); if (!r.width) return; const mx = (vw / 2 - cam.x) / cam.z, my = (vh / 2 - cam.y) / cam.z;
    vw = r.width; vh = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); cam.x = vw / 2 - mx * cam.z; cam.y = vh / 2 - my * cam.z; clampCam();
    if (ready) S ? scene() : poster(); // 寸法変更で消えた画面をすぐ描き直す(ちらつき防止)
  }
  $('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(1 / 1.35); $('zfit').onclick = () => look(D.THRONE[0], 9);
  $('menu').onclick = menu; $('power').onclick = levelUp; $('speed').onclick = () => { speed = { 1: 2, 2: 4, 4: 1 }[speed]; hud(); }; $('pause').onclick = () => { paused = !paused; hud(); };
  const miniGo = e => { const r = mini.getBoundingClientRect(); look((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H); };
  mini.addEventListener('pointerdown', e => { if (!S) return; e.preventDefault(); try { mini.setPointerCapture(e.pointerId); } catch {} miniGo(e); }); mini.addEventListener('pointermove', e => { if (S && e.buttons) miniGo(e); });

  $('popen').onclick = () => fold(false); $('tooloff').onclick = () => { tool = 'look'; draw(true); };

  // ---------- 入力 ----------
  const ptr = new Map(); let g1 = null, pinch = null;
  const world = e => { const r = cv.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top, x: (e.clientX - r.left - cam.x) / cam.z - .5, y: (e.clientY - r.top - cam.y) / cam.z - .5 }; };
  const tile = p => { const x = Math.round(p.x), y = Math.round(p.y); return Sim.inb(x, y) ? at(x, y) : -1; };
  function paint(p, first) {
    const i = tile(p); if (i < 0 || g1.seen.has(i)) return; g1.seen.add(i); if (g1.on == null) g1.on = S.jobs[i] !== tool; // 最初の1マスで「指示」か「取り消し」か決める
    if (!g1.on) { if (S.jobs[i] === tool) Sim.job(S, tool, i, false); return; } const e = Sim.job(S, tool, i); if (e && first) { toast(e); Sound.play('err'); g1.on = null; }
  }
  cv.addEventListener('pointerdown', e => { if (!S) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} const p = world(e); ptr.set(e.pointerId, p); if (ptr.size === 1) g1 = { p, moved: false, cx: cam.x, cy: cam.y, seen: new Set(), pan: e.button > 0 || moving || aim || !['dig', 'fill'].includes(tool) }; else { g1 = null; pinch = null; } });
  cv.addEventListener('pointermove', e => {
    if (!S) return; const p = world(e); if (e.pointerType !== 'touch') hover = p; if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, p);
    if (ptr.size >= 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.px - b.px, a.py - b.py), mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2; if (pinch) { chase = false; cam.x += mx - pinch.mx; cam.y += my - pinch.my; zoom(d / Math.max(1, pinch.d), mx, my); } pinch = { d, mx, my }; return; }
    if (!g1) return; if (!g1.moved && Math.hypot(p.px - g1.p.px, p.py - g1.p.py) > 8) { g1.moved = true; if (!g1.pan) paint(g1.p, true); g1.last = g1.p; } if (!g1.moved) return;
    if (g1.pan) { chase = false; cam.x = g1.cx + p.px - g1.p.px; cam.y = g1.cy + p.py - g1.p.py; clampCam(); }
    else { const n = Math.ceil(Math.hypot(p.x - g1.last.x, p.y - g1.last.y) * 2) || 1; for (let i = 1; i <= n; i++) paint({ x: g1.last.x + (p.x - g1.last.x) * i / n, y: g1.last.y + (p.y - g1.last.y) * i / n }); g1.last = p; }
  });
  const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = null; const q = g1; if (ptr.size) return; if (q && e.type === 'pointerup' && !q.moved) { if (q.pan) tap(q.p, e.pointerType === 'touch'); else paint(q.p, true); } g1 = null; if (q && !q.pan) guide(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => hover = null);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!S) return; const p = world(e); zoom(Math.exp(-e.deltaY * .0015), p.px, p.py); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
  function tap(p, finger) {
    const i = tile(p); if (i < 0) return; if (aim) return castAt(aim, p.x, p.y);
    if (moving) { const id = moving; if (act(Sim.moveMon(S, id, i))) { moving = null; draw(); } return; }
    if (def(tool)) { const k = tool, e = Sim.place(S, k, i); if (!e || (!S.objs[i] && !Sim.monAt(S, i))) return act(e); }
    // 指の太さを見込んで近いユニットを優先して選ぶ
    let u = null, bd = .75; for (const q of S.units) if (S.seen[Sim.cell(q)] && !q.down && !q.temp) { const d = Math.hypot(q.x - p.x, q.y - p.y) - (q.cow ? .3 : 0); if (d < bd) { bd = d; u = q; } } u ||= S.units.find(q => q.down && q.home === i && q.side === 'mine');
    if (u) { sel = { t: 'mon', id: u.id }; tool = 'look'; return draw(); }
    if (S.seen[i]) { const y = i / W | 0, en = y <= Sim.GATE ? S.ents.findIndex(e => e.known && Math.abs(e.x - i % W) <= 1) : -1; if (en >= 0) { sel = { t: 'ent', id: en }; return draw(); } if (S.objs[i]) { sel = { t: 'obj', id: i }; tool = 'look'; return draw(); } }
    if (!S.king.dead && Math.hypot(S.king.x - p.x, S.king.y - p.y) < .6 && sel?.t !== 'king') { sel = { t: 'king', id: 0 }; return draw(); }
    if (sel) { sel = null; draw(); }
    if (finger) return; // 指での移動はスティックに任せ、誤タップで動かないようにする
    let b = -1; bd = 1.6; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const tx = Math.round(p.x) + x, ty = Math.round(p.y) + y; if (Sim.inb(tx, ty) && S.tiles[at(tx, ty)] === 1 && S.seen[at(tx, ty)]) { const d = Math.hypot(tx - p.x, ty - p.y); if (d < bd) { bd = d; b = at(tx, ty); } } }
    if (b >= 0) { if (Sim.order(S, b)) rings.push({ x: b % W, y: b / W | 0, r: .5, t: now, life: .4, col: '#ffd24a' }); else if (!S.king.dead) toast('そこへの道がない'); }
  }
  const held = new Set(), DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener('keydown', e => {
    if (!S || !modal.hidden || e.ctrlKey || e.metaKey || e.altKey) return; if (DIR[e.code]) { e.preventDefault(); held.add(e.code); }
    if (e.code === 'KeyJ' && !e.repeat) swing(true);
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { paused = !paused; hud(); } }
    if (/^Digit[1-5]$/.test(e.code)) spell(Object.keys(D.SPELL)[e.code[5] - 1]); if (e.code === 'Escape') { aim = sel = moving = null; tool = 'look'; draw(); }
  });
  addEventListener('keyup', e => { held.delete(e.code); if (e.code === 'KeyJ') swing(false); }); addEventListener('blur', () => { held.clear(); swing(false); });
  // 移動スティック(タッチ端末)。左手で動かしながら右手で魔法や選択ができるよう、地図とは別に指を追う
  const pad = $('stick'), knob = pad.firstElementChild; let padId = null;
  function setStick(e) {
    const r = pad.getBoundingClientRect(), R = r.width / 2 - 24; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    stick.x = x; stick.y = y; stick.on = d > .22; knob.style.transform = `translate(${x * R}px,${y * R}px)`;
  }
  function dropStick() { padId = null; stick.on = false; stick.x = stick.y = 0; knob.style.transform = ''; pad.className = ''; }
  pad.addEventListener('pointerdown', e => { e.preventDefault(); if (!S || padId != null) return; padId = e.pointerId; try { pad.setPointerCapture(padId); } catch {} pad.className = 'on'; setStick(e); if (paused) toast('停止中。「再開」で動ける'); else if (S.king.dead) toast('魔王は復活を待っている'); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === padId) setStick(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === padId) dropStick(); });
  addEventListener('blur', dropStick);
  const showStick = () => { pad.hidden = !touchUI; }; showStick();
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touchUI) { touchUI = true; showStick(); draw(); } }, true);
  function follow(dt) { const k = S.king; if (!chase || k.dead) return; const q = 1 - Math.exp(-7 * dt), p = lerp(k); cam.x += (vw / 2 - (p.x + .5) * cam.z - cam.x) * q; cam.y += (vh / 2 - (p.y + .5) * cam.z - cam.y) * q; clampCam(); }
  function steer() { // スティックは倒した角度のまま、キーは同時押しで斜めにも進む
    let x = 0, y = 0; if (stick.on) { const d = Math.hypot(stick.x, stick.y), f = Math.min(1, (d - .1) / .7); x = stick.x / d * f; y = stick.y / d * f; } else if (held.size) { for (const c of held) { x += DIR[c][0]; y += DIR[c][1]; } x = Math.sign(x); y = Math.sign(y); const d = Math.hypot(x, y) || 1; x /= d; y /= d; }
    if (x || y) chase = true; Sim.drive(S, x, y);
  }
  // 通常攻撃。押している間は続けて攻撃する
  function swing(on) { if (on && (!S || !modal.hidden)) return; if (on && paused) toast('停止中。「再開」で戦える'); atkOn = on; $('atk').className = on ? 'on' : ''; if (!S) return; const aimAt = on && !touchUI && hover && aim == null; Sim.attack(S, on, aimAt ? hover.x - S.king.x : 0, aimAt ? hover.y - S.king.y : 0); }
  const atk = $('atk'); let atkId = null;
  atk.addEventListener('pointerdown', e => { e.preventDefault(); if (atkId != null) return; atkId = e.pointerId; try { atk.setPointerCapture(atkId); } catch {} swing(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) atk.addEventListener(t, e => { if (e.pointerId === atkId) { atkId = null; swing(false); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S) { persist(); paused = true; hud(); } });

  // ---------- 演出 ----------
  const onScreen = (x, y) => { const sx = cam.x + x * cam.z, sy = cam.y + y * cam.z; return sx > -60 && sy > -60 && sx < vw + 60 && sy < vh + 60; };
  const spark = (x, y, n, col, v = 2) => { if (!onScreen(x, y)) return; if (calm.matches) n = Math.ceil(n / 3); for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * 6.28, s = v * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: now, life: .3 + Math.random() * .4, col, r: .04 + Math.random() * .06 }); } };
  const pop = (x, y, s, col, big) => { if (texts.length < 70 && onScreen(x, y)) texts.push({ x: x + Math.random() * .3 - .15, y: y - .5, s, col, t: now, big }); };
  const ring = (x, y, r, col, life = .5, fill) => rings.push({ x, y, r, t: now, life, col, fill }), snd = (k, e) => { if (!e || onScreen(e.x, e.y)) Sound.play(k); };
  function effects() {
    for (const e of S.fx) switch (e.t) {
      case 'say': toast(e.m); if (e.hot) Sound.play('gate'); break;
      case 'dmg': pop(e.x, e.y, e.n, e.foe ? '#fff' : '#ff8a70'); break;
      case 'kill': spark(e.x, e.y, e.boss ? 40 : 12, '#ffd24a', e.boss ? 4 : 2); if (e.g) pop(e.x, e.y - .3, `+${e.g}G`, '#ffd24a', 1); snd('kill', e); if (e.boss) { banner(D.HERO[e.k].name + ' 討伐'); shake = .4; } break;
      case 'jail': spark(e.x, e.y, 10, '#aab3b8'); pop(e.x, e.y - .3, '捕獲', '#cfe9ee', 1); snd('place', e); break;
      case 'slash': spark(e.x, e.y - .1, 3, '#fff'); snd('slash', e); break; case 'swing': rings.push({ ...e, swing: 1, t: now, life: .2 }); snd('claw', e); break;
      case 'trap': if (e.r) ring(e.x, e.y, e.r, '#ff7a3d', .4, 1); spark(e.x, e.y, 6, e.k === 'spike' ? '#e8edf0' : '#ff9a3d'); snd(e.r ? 'boom' : 'trap', e); break;
      case 'boom': spark(e.x, e.y, 6, '#ffb050'); if (e.r) { ring(e.x, e.y, e.r, '#ff9a3d', .3, 1); snd('boom', e); } break;
      case 'cast': ring(e.x, e.y, e.r, { fire: '#ff5a3c', fear: '#d8202a', summon: '#f1e6cf', heal: '#ff7aa0', eye: '#7ee0ea' }[e.k], .5, 1); if (e.k === 'fire') { spark(e.x, e.y, 26, '#ff9a3d', 3.5); shake = Math.max(shake, .15); } Sound.play('cast'); break;
      case 'dig': spark(e.x, e.y, 8, '#a86a58'); if (e.g) { pop(e.x, e.y, `+${e.g}G`, '#ffd24a', 1); snd('gold', e); } else if (e.m) { pop(e.x, e.y, `魔素+${e.m}`, '#9fe2ee', 1); snd('gold', e); } else { pop(e.x, e.y, `-${e.c}G`, '#c9a79a'); snd('dig', e); } break;
      case 'fill': case 'place': spark(e.x, e.y, 8, '#e9dfc9'); snd('place', e); break; case 'gate': spark(e.x, e.y, 14, '#c9ced1'); Sound.play('gate'); break;
      case 'up': case 'mlevel': ring(e.x, e.y, .7, '#ffd24a'); if (e.t === 'mlevel') pop(e.x, e.y, 'Lv UP', '#ffd24a', 1); snd('up', e); break;
      case 'tame': ring(e.x, e.y, 1.4, '#d8202a', .8, 1); spark(e.x, e.y, 24, '#ff5a3c'); pop(e.x, e.y, '隷属', '#ff9a7a', 1); Sound.play('level'); break; case 'cow': pop(e.x, e.y - .2, '弱った', '#ffd24a', 1); break;
      case 'guest': snd('up', { x: S.king.x, y: S.king.y }); break; case 'gold2': ring(e.x, e.y, 1.4, '#ffd24a', .8, 1); Sound.play('gold'); break;
      case 'love': pop(e.x, e.y - .3, e.f > 1 ? '大好物' : 'うれしい', '#ff9ac0', 1); spark(e.x, e.y, 8 * e.f, '#ff9ac0'); snd('gold', e); break; case 'fuse': ring(e.x, e.y, 2, '#d86ae0', 1, 1); spark(e.x, e.y, 40, '#f0b8ff', 3.5); banner('合体'); Sound.play('level'); break;
      case 'evolve': ring(e.x, e.y, 1.6, '#ffd24a', .9, 1); spark(e.x, e.y, 30, '#ffe9a0', 3); pop(e.x, e.y - .3, '進化', '#ffd24a', 1); Sound.play('level'); break; case 'call': ring(e.x, e.y, 1.1, '#b98ad8', .6, 1); snd('up', e); break;
      case 'found': banner('天然ダンジョンを発見'); ring(e.x, e.y, 5, '#ffd24a', 1.2); Sound.play('level'); break;
      case 'gold': pop(e.x, e.y, `+${e.n}G`, '#ffd24a', 1); snd('gold', e); break; case 'pop': pop(e.x, e.y, e.m, '#cfe9ee', 1); break;
      case 'level': ring(e.x, e.y, 1.6, '#ff5a3c', .8); if (e.king) { pop(e.x, e.y - .5, '魔王 Lv UP', '#ff9a7a', 1); toast('魔王の力が増した。上の「力を得る」から選ぼう'); } Sound.play('level'); break;
      case 'heal': pop(e.x, e.y, '+' + e.n, '#8fe39a'); break; case 'core': shake = Math.max(shake, .22); pop(e.x, e.y - .4, '-' + e.n, '#ff5a3c', 1); Sound.play('core'); break;
      case 'boss': banner(e.name); Sound.play('boss'); break; case 'rage': banner('勇者が覚醒した'); shake = .4; Sound.play('boss'); break;
      case 'kingdown': toast('魔王が倒れた。15秒後に玉座で復活する'); spark(e.x, e.y, 30, '#a3182c', 3); break; case 'mondown': spark(e.x, e.y, 10, '#b9a7a0'); break; case 'rise': ring(e.x, e.y, .7, '#f1e6cf'); break;
      case 'steal': pop(e.x, e.y, `${e.n}Gの宝`, '#ffd24a', 1); break; case 'stolen': Sound.play('err'); break; case 'tele': ring(e.x, e.y, 1, '#7ee0ea', .6, 1); spark(e.x, e.y, 16, '#cfe9ee'); pop(e.x, e.y, '転移', '#9fe2ee', 1); break;
      case 'breach': spark(e.x, e.y, 16, '#a86a58', 3); snd('dig', e); break; case 'knock': spark(e.x, e.y, 3, '#c9ced1'); snd('trap', e); break; case 'break': spark(e.x, e.y, 24, '#c9ced1', 3); Sound.play('boom'); break;
      case 'dawn': toast(`${e.day}日目の朝。領地の恵み+${e.inc}G、魔物の糧-${e.u}G`); if (S.tut) break; dawnSave = Sim.save(S); set(DAWN, dawnSave); break;
      case 'tut': ring(S.king.x, S.king.y, 1.2, '#ffd24a', .7); Sound.play('up'); persist(); draw(); break; case 'tutdone': setTimeout(() => { if (S?.tut) tutorialEnd(); }, 900); break;
      case 'goal': persist(); goalDone(e.k); break; case 'over': shake = .8; aim = null; Sound.play('boss'); setTimeout(() => { if (S?.over) over(); }, 1100); break;
    }
    S.fx.length = 0;
  }

  // ---------- 描画 ----------
  // 地形は 12×12 マスの断片に分けて作り置きし、変わった所だけ描き直す(iPad のメモリ対策)
  const TS = 64, CN = 12, chunks = new Map(); let miniStale = true, budget = 0;
  function chunk(cx, cy) {
    const k = cx + ',' + cy; let c = chunks.get(k);
    if (c && !c.stale) { chunks.delete(k); chunks.set(k, c); return c.cv; }
    if (c && budget <= 0) return c.cv; budget--;
    if (!c) { if (chunks.size >= 48) { const o = chunks.keys().next().value; c = chunks.get(o); chunks.delete(o); } else { const v = document.createElement('canvas'); v.width = v.height = CN * TS; c = { cv: v, g: v.getContext('2d') }; } chunks.set(k, c); }
    c.stale = false; Art.terrain(c.g, S, TS, cx * CN, cy * CN, CN); return c.cv;
  }
  function flushDirty() { if (!S.dirty.length) return; for (const i of S.dirty) { const x = i % W, y = i / W | 0; for (let b = y - 3; b <= y + 3; b += 3) for (let a = x - 3; a <= x + 3; a += 3) { const c = chunks.get((a / CN | 0) + ',' + (b / CN | 0)); if (c) c.stale = true; } } S.dirty.length = 0; miniStale = true; }
  function bar(x, y, w, f, col) { g.fillStyle = '#1a0d12'; g.fillRect(x - w / 2 - .03, y - .03, w + .06, .13); g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, f), .07); }
  const ORB = { ice: ['#7ee0ea', '#ffffff'], dark: ['#a05ad8', '#f0d8ff'], web: ['#e9e4ea', '#ffffff'], spirit: ['#8fe39a', '#ffffff'] };
  const GROUND = { spike: 1, swamp: 1, chain: 1, flame: 1 };
  // 近い順に3つまで、まだ見ぬ天然ダンジョンの気配を示す
  const hints = () => S.lairs.filter(l => l.state === 'hidden' && (!S.tut || l.id === 0)).sort((a, b) => Math.hypot(a.x - 48, a.y - 14) - Math.hypot(b.x - 48, b.y - 14)).slice(0, 3);
  function scene() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#10080c'; g.fillRect(0, 0, cv.width, cv.height); flushDirty(); budget = 6;
    const z = cam.z * dpr, sh = shake > 0 && !calm.matches ? shake * 8 * dpr : 0, ox = Math.round(cam.x * dpr + (Math.random() - .5) * sh), oy = Math.round(cam.y * dpr + (Math.random() - .5) * sh), rt = S.t;
    const x0 = Math.max(0, Math.floor(-cam.x / cam.z)), y0 = Math.max(0, Math.floor(-cam.y / cam.z)), x1 = Math.min(W - 1, Math.ceil((vw - cam.x) / cam.z)), y1 = Math.min(H - 1, Math.ceil((vh - cam.y) / cam.z));
    for (let b = y0 / CN | 0; b <= (y1 / CN | 0); b++) for (let a = x0 / CN | 0; a <= (x1 / CN | 0); a++) { const X = Math.floor(a * CN * z + ox), Y = Math.floor(b * CN * z + oy), X2 = Math.floor((a + 1) * CN * z + ox), Y2 = Math.floor((b + 1) * CN * z + oy); g.drawImage(chunk(a, b), X, Y, X2 - X, Y2 - Y); }
    g.setTransform(z, 0, 0, z, ox, oy); g.translate(.5, .5); // 以後、整数座標がマスの中心
    const vis = (x, y) => x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2;
    if (cam.z > 16) for (let y = y0; y <= y1 + 1 && y < H; y++) for (let x = x0; x <= x1; x++) if (Art.isTorch(S, x, y)) Art.torch(g, x, y - .88, .8, now + x);
    // 工事の指示
    for (const k in S.jobs) { const x = k % W, y = k / W | 0; if (!vis(x, y)) continue; const d = S.jobs[k] === 'dig'; g.fillStyle = d ? '#ffd24a3c' : '#9fe2ee3c'; g.fillRect(x - .46, y - .46, .92, .92); g.strokeStyle = d ? '#ffd24a' : '#9fe2ee'; g.lineWidth = .05; g.strokeRect(x - .42, y - .42, .84, .84); }
    const list = [];
    for (const i in S.objs) {
      const x = i % W, y = i / W | 0; if (!S.seen[i] || !vis(x, y)) continue; const o = S.objs[i], p = { t: now, lv: o.lv, off: !!o.off, hot: rt - (o.hot ?? -9) < .3, empty: o.k === 'chest' && !o.loot, own: o.k === 'den' && S.lairs[o.lair].state === 'owned' };
      if (GROUND[o.k]) Art.obj(g, o.k, x, y, .96, p); else list.push([y - .05, () => { Art.obj(g, o.k, x, y, .96, o.k === 'cache' || o.k === 'den' ? { ...p, lv: 1 } : p); if (o.k === 'door') { const m = D.OBJ.door.hp * Sim.objPower(o); if (o.hp < m - 1) bar(x, y - .6, .8, o.hp / m, '#c9ced1'); } }]);
    }
    for (const e of S.ents) if (e.known && vis(e.x, 2)) list.push([2.1, () => { const m = Sim.gateMax(e); Art.gate(g, e.x, Sim.GATE, e, e.hp / m); if (e.hp < m) bar(e.x, 1, 2, e.hp / m, '#c9ced1'); }]);
    const [tx, ty] = D.THRONE; if (vis(tx, ty)) list.push([ty + .1, () => Art.throne(g, tx, ty, 1.15, now, S.core / Sim.coreMax(S))]);
    const U = (k, u, col, at = lerp(u)) => { if (!vis(u.x, u.y)) return; list.push([at.y, () => {
      const x = at.x, y = at.y, a = Math.max(0, 1 - (rt - (u.atkT ?? -9)) / .22), hit = rt - (u.hit ?? -9) < .09, big = D.HERO[k]?.boss || D.MON[k]?.cap > 1 || k === 'king' || u.lead;
      if (u.side === 'wild') { g.fillStyle = u.cow ? '#ffd24a66' : '#ff5a3c30'; g.beginPath(); g.ellipse(x, y + .3, .42, .16, 0, 0, 7); g.fill(); }
      if (u.follow) { g.strokeStyle = '#d8202a'; g.lineWidth = .05; g.beginPath(); g.ellipse(x, y + .3, .38, .14, 0, 0, 7); g.stroke(); }
      Art.unit(g, k, x, y - .08, (u.temp ? .8 : .92) * (hit ? 1.07 : 1), { t: now + (u.id || 0) * .37, moving: rt - (u.mv ?? -9) < .1, atk: a, face: u.face, rage: u.rage, lead: u.lead, alpha: u.rise || u.temp || u.tele ? .75 : 1 }); g.globalAlpha = 1;
      const top = big ? .98 : .62; if (u.hp < u.max - 1) bar(x, y - top, big ? 1.1 : .62, u.hp / u.max, col);
      if (u.stun > 0) { g.strokeStyle = '#ffd24a'; g.lineWidth = .05; g.beginPath(); g.ellipse(x, y - top + .16, .22, .07, 0, now * 6, now * 6 + 4.5); g.stroke(); }
      if (u.dot || u.slow > .35) { const col = u.dot ? (Math.sin(now * 9) > 0 ? '#ff9a3d' : '#c9f06a') : '#9fe2ee'; g.fillStyle = col; for (let i = 0; i < 3; i++) { const q = (now * 1.3 + i / 3) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.arc(x + (i - 1) * .16, y + .1 - q * .5, .045, 0, 7); g.fill(); } g.globalAlpha = 1; }
      if (u.tele > 0) { g.strokeStyle = '#7ee0ea'; g.lineWidth = .06; g.beginPath(); g.ellipse(x, y + .32, .5, .2, 0, 0, 6.28 * (1 - u.tele / 2.3)); g.stroke(); }
      if (u.cow) { const q = Math.sin(now * 6) * .06; g.fillStyle = '#ffd24a'; g.strokeStyle = '#1a0d12'; g.lineWidth = .05; g.beginPath(); g.moveTo(x - .16, y - top - .42 + q); g.lineTo(x + .16, y - top - .42 + q); g.lineTo(x, y - top - .16 + q); g.closePath(); g.stroke(); g.fill(); }
      if (u.loot) Art.obj(g, 'chest', x - .2, y + .1, .32, {});
    }]); };
    for (const u of S.imps) U('imp', { ...u, hp: 1, max: 1 }, '', lerp(u)); for (const u of S.units) if (!u.down && S.seen[Sim.cell(u)]) U(u.skin || u.k, u, u.side === 'wild' ? '#ff9a3d' : '#6fce6a'); for (const f of S.foes) U(f.k, f, '#ff6a50'); if (!S.king.dead) U('king', S.king, '#ffd24a');
    if (!S.king.dead && S.king.ax != null) { const p = lerp(S.king), a = Math.atan2(S.king.ay, S.king.ax), c = Math.cos(a), s = Math.sin(a), X = p.x + c * .72, Y = p.y + .22 + s * .55; g.fillStyle = '#ffd24a'; g.strokeStyle = '#1a0d12'; g.lineWidth = .05; g.beginPath(); g.moveTo(X + c * .17, Y + s * .17); g.lineTo(X - s * .14, Y + c * .14); g.lineTo(X + s * .14, Y - c * .14); g.closePath(); g.stroke(); g.fill(); } // 攻撃の向き
    list.sort((a, b) => a[0] - b[0]); for (const l of list) l[1]();
    for (const s of S.shots) { const p = lerp(s); if (s.k === 'archer' || s.shot === 'arrow') { const a = Math.atan2(s.v.y - p.y, s.v.x - p.x); g.save(); g.translate(p.x, p.y - .1); g.rotate(a); g.fillStyle = '#f4ead5'; g.fillRect(-.22, -.02, .4, .045); g.restore(); } else if (ORB[s.shot]) { const [a, b] = ORB[s.shot]; g.fillStyle = a + '70'; g.beginPath(); g.arc(p.x, p.y - .1, .2, 0, 7); g.fill(); g.fillStyle = a; g.strokeStyle = '#1a0d12'; g.lineWidth = .035; g.beginPath(); g.arc(p.x, p.y - .1, .12, 0, 7); g.fill(); g.stroke(); g.fillStyle = b; g.beginPath(); g.arc(p.x - .03, p.y - .13, .05, 0, 7); g.fill(); } else Art.flame(g, p.x, p.y, s.shot === 'breath' ? 1.4 : .8, now); }
    // 選択・照準
    const boxAt = (x, y, col) => { g.strokeStyle = col; g.lineWidth = .08; g.strokeRect(x - .46, y - .46, .92, .92); };
    if (sel?.t === 'mon') { const u = S.units.find(q => q.id === sel.id); if (u && !u.down) { const p = lerp(u); boxAt(p.x, p.y, '#fff'); if (u.side === 'mine') { g.setLineDash([.15, .12]); boxAt(u.home % W, u.home / W | 0, '#ffffff90'); g.setLineDash([]); } } }
    if (sel?.t === 'obj') { const x = sel.id % W, y = sel.id / W | 0, r = { flame: 1.6, spring: 3, banner: 3, ward: 6 }[S.objs[sel.id]?.k]; boxAt(x, y, '#fff'); if (r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = '#ffffff90'; g.lineWidth = .05; g.stroke(); } }
    if (S.king.dest != null) { g.strokeStyle = '#ffd24a90'; g.lineWidth = .06; g.beginPath(); g.ellipse(S.king.dest % W, (S.king.dest / W | 0) + .25, .35, .15, 0, 0, 7); g.stroke(); }
    if (hover && ptr.size < 2) {
      const i = tile(hover); if (aim) { g.beginPath(); g.arc(hover.x, hover.y, D.SPELL[aim].r, 0, 7); g.fillStyle = '#ff5a3c40'; g.fill(); g.strokeStyle = '#ff5a3c'; g.lineWidth = .06; g.stroke(); }
      else if (i >= 0 && tool !== 'look') { const x = i % W, y = i / W | 0, bad = def(tool) && Sim.spotErr(S, i); if (def(tool) && !bad) { g.globalAlpha = .55; if (D.MON[tool]) Art.unit(g, tool, x, y - .08, .92, { t: 1, alpha: .55 }); else Art.obj(g, tool, x, y, .96, { t: now }); g.globalAlpha = 1; } boxAt(x, y, bad ? '#ff5a3c' : '#ffffffa0'); }
    }
    // エフェクト
    rings = rings.filter(r => now - r.t < r.life);
    for (const r of rings) { const q = (now - r.t) / r.life; g.globalAlpha = 1 - q; if (r.swing) { const k = Math.min(1, q * 2.2), s = r.a - r.w, e = s + r.w * 2 * k; for (const [m, c, lw] of [[.92, '#ff5a3c', .16], [.74, '#ffd24a', .1], [.56, '#ff5a3c', .07]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.arc(r.x, r.y, r.r * m, s, e); g.stroke(); } g.lineCap = 'butt'; } else { g.beginPath(); g.arc(r.x, r.y, r.r * (.4 + .6 * Math.sqrt(q)), 0, 7); g.strokeStyle = r.col; g.lineWidth = .1; g.stroke(); if (r.fill) { g.globalAlpha *= .4; g.fillStyle = r.col; g.fill(); } } }
    g.globalAlpha = 1; parts = parts.filter(p => now - p.t < p.life); for (const p of parts) { const q = now - p.t; g.globalAlpha = 1 - q / p.life; g.fillStyle = p.col; g.fillRect(p.x + p.vx * q - p.r / 2, p.y + p.vy * q + 3 * q * q - p.r / 2, p.r, p.r); }
    // Safari は 1px 未満のフォントを正しく描けないので画面座標で文字を描く
    g.globalAlpha = 1; texts = texts.filter(t => now - t.t < .9); g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#1a0d12';
    const write = (s, x, y, fs, col) => { g.font = `800 ${fs}px "M PLUS Rounded 1c",sans-serif`; g.lineWidth = fs * .25; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    for (const l of hints()) if (vis(l.x, l.y)) { const x = (l.x + .5) * z + ox, y = (l.y + .5) * z + oy; write('？', x, y, Math.max(26 * dpr, z), '#ffd24a'); write(l.spied ? l.name : '魔物の気配', x, y + 20 * dpr, 13 * dpr, '#f1e6cf'); }
    for (const l of S.lairs) if (l.state !== 'hidden' && vis(l.x, l.y)) write(l.name, (l.x + .5) * z + ox, (l.y - .5) * z + oy, 12 * dpr, l.state === 'owned' ? '#ff9a7a' : '#f1e6cf');
    for (const t of texts) { const q = (now - t.t) / .9; g.globalAlpha = Math.min(1, 2 - q * 2); write(t.s, (t.x + .5) * z + ox, (t.y + .5 - q * .7) * z + oy, Math.max(11 * dpr, z * (t.big ? .38 : .3)), t.col); } g.globalAlpha = 1;
  }
  const mbase = document.createElement('canvas'); mbase.width = W; mbase.height = H; const mb = mbase.getContext('2d'), MC = [[74, 44, 50], [190, 164, 148], [44, 28, 34], [255, 210, 74], [80, 180, 215], [235, 80, 130], [40, 110, 125], [225, 90, 40], [130, 112, 114]];
  function drawMini() {
    if (miniStale) { const im = mb.createImageData(W, H); for (let i = 0; i < W * H; i++) { const c = S.seen[i] ? MC[S.tiles[i]] : [23, 12, 17]; im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; } mb.putImageData(im, 0, 0); miniStale = false; }
    mg.imageSmoothingEnabled = false; mg.drawImage(mbase, 0, 0, 192, 144); const dot = (x, y, c, r = 3) => { mg.fillStyle = c; mg.fillRect(x * 2 + 1 - r / 2, y * 2 + 1 - r / 2, r, r); };
    for (const i in S.jobs) dot(i % W, i / W | 0, '#ffd24a', 2); for (const u of S.units) if (!u.down && S.seen[Sim.cell(u)]) dot(u.x, u.y, u.side === 'wild' ? '#ff9a3d' : '#7be077'); for (const f of S.foes) dot(f.x, f.y, '#ff4030', 4); dot(D.THRONE[0], D.THRONE[1], '#a3182c', 6); if (!S.king.dead) dot(S.king.x, S.king.y, '#fff', 5);
    mg.font = '800 15px sans-serif'; mg.textAlign = 'center'; mg.fillStyle = '#ffd24a'; for (const l of hints()) mg.fillText('?', l.x * 2, l.y * 2 + 5); mg.strokeStyle = '#fff'; mg.lineWidth = 1.5; mg.strokeRect(-cam.x / cam.z * 2, -cam.y / cam.z * 2, vw / cam.z * 2, vh / cam.z * 2);
  }
  // タイトル画面の一枚絵
  function poster() {
    const w = cv.width, h = cv.height, wide = w > h, kx = wide ? w * .72 : w * .5, ks = wide ? Math.min(h * .62, w * .4) : Math.min(w * .72, h * .36), fy = wide ? h * .8 : h * .47;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7c1424'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(kx, fy - ks * .5, 0, kx, fy - ks * .5, Math.max(w, h) * .62); gr.addColorStop(0, '#f0713a'); gr.addColorStop(.35, '#b32a2c'); gr.addColorStop(1, '#4c0d1b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    { const mx = kx + ks * .02, my = fy - ks * .86, r = ks * .36, q = g.createRadialGradient(mx - r * .3, my - r * .3, 0, mx, my, r); q.addColorStop(0, '#ffb09a'); q.addColorStop(.6, '#ee5340'); q.addColorStop(1, '#c42a2c'); g.fillStyle = '#ff7a5a30'; g.beginPath(); g.arc(mx, my, r * 1.12, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill(); g.fillStyle = '#a81f2830'; for (const [a, b, s] of [[.3, -.35, .2], [-.4, .1, .14], [.45, .2, .1], [-.1, -.55, .12]]) { g.beginPath(); g.arc(mx + a * r, my + b * r, s * r, 0, 7); g.fill(); } } // 赤い月
    // 鍾乳石と床。skin は今の輪郭を石の質感で塗る
    const skin = (k, a) => { const t = Art.tex[k]; if (!t) return; g.save(); g.clip(); g.globalAlpha = a; g.scale(dpr, dpr); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w / dpr, h / dpr); g.restore(); };
    g.fillStyle = '#2b0f18'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 14; i++) { const x = w * i / 14; g.lineTo(x, h * (.04 + .1 * Math.abs(Math.sin(i * 2.7)))); g.lineTo(x + w / 28, h * .03); } g.lineTo(w, 0); g.fill(); skin('rock', .55);
    if (Art.tex.floor) { g.beginPath(); g.rect(0, fy, w, h - fy); skin('floor', .8); const q = g.createLinearGradient(0, fy, 0, fy + h * .16); q.addColorStop(0, '#1a0812e0'); q.addColorStop(1, '#3a102040'); g.fillStyle = q; g.fillRect(0, fy, w, h); } else { g.fillStyle = '#3a1720'; g.fillRect(0, fy, w, h); g.fillStyle = '#4d222b';
    for (let r = 0; r < 7; r++) for (let q = -1; q < 13; q++) { const rh = h * .035 * (1 + r * .25), y = fy + h * .012 + r * rh * 1.05, bw = w / 11; g.fillRect(q * bw + (r % 2) * bw / 2, y, bw - 4 * dpr, rh - 4 * dpr); } }
    for (const x of wide ? [.47, .96] : [.08, .92]) Art.torch(g, w * x, fy - ks * .5, ks * .3, now + x);
    if (Art.pics.kingfull) { const l = w * (wide ? .435 : .015), r = w * .985, K = Math.min(ks * .62, (r - l) / 2.54); Art.unit(g, 'kingfull', Math.min(Math.max(kx, l + K * 1.2), r - K * 1.34), fy - ks * .12, K, { t: now, ow: .5 }); } else Art.throne(g, kx, fy - ks * .2, ks * .98, now, 1, .45), Art.unit(g, 'king', kx, fy - ks * .1, ks * .72, { t: now, ow: .5 });
    const m = ['orc', 'slime', 'skeleton', 'goblin'], s = ks * .3;
    m.forEach((k, i) => { const p = [[-.62, .1], [-.38, .2], [.3, .2], [.5, .1]][i]; Art.unit(g, k, kx + ks * p[0] * (wide ? 1 : .88), fy + ks * p[1] - s * .3, s, { t: now + i, face: p[0] > 0 ? -1 : 1, ow: .7 }); });
    if (!wide) { const q = g.createLinearGradient(0, h * .5, 0, h * .66); q.addColorStop(0, '#2b0f1800'); q.addColorStop(1, '#2b0f18'); g.fillStyle = q; g.fillRect(0, h * .5, w, h); }
  }

  // ---------- ループ ----------
  // 規則は一定間隔で進み、描画はその間を補う。120Hz の画面でも動きが途切れない
  const was = new WeakMap(); let mix = 1;
  const mark1 = u => { const q = was.get(u); if (q) { q.x = u.x; q.y = u.y; } else was.set(u, { x: u.x, y: u.y }); };
  function snap() { mark1(S.king); S.units.forEach(mark1); S.foes.forEach(mark1); S.imps.forEach(mark1); S.shots.forEach(mark1); }
  function lerp(u) { const q = was.get(u); return !q || Math.abs(q.x - u.x) + Math.abs(q.y - u.y) > 1 ? u : { x: q.x + (u.x - q.x) * mix, y: q.y + (u.y - q.y) * mix }; }
  let last = performance.now(), acc = 0, tick = 0, slow = 0, keep = 0;
  function frame(ts) {
    requestAnimationFrame(frame); const dt = Math.min(.1, Math.max(0, (ts - last) / 1000)); last = ts; now += dt; shake = Math.max(0, shake - dt); if (!S) return poster();
    if (!paused && modal.hidden && !S.over) {
      const DT = speed > 1 ? 1 / 30 : 1 / 60, t0 = performance.now(); acc = Math.min(acc + dt * speed, .3);
      while (acc >= DT && !S.over) { steer(); snap(); Sim.step(S, DT); acc -= DT; if (performance.now() - t0 > 24) { acc = 0; break; } } // 重いときは時間を遅らせて操作感を守る
      mix = Math.min(1, acc / DT); follow(dt);
      if ((keep += dt) > 10) { keep = 0; persist(); }
    }
    if (S.fx.length) effects(); if (!S) return;
    if ((tick += dt) > .15) { tick = 0; hud(); live(); drawMini(); } if ((slow += dt) > .5) { slow = 0; draw(); } scene();
  }
  ready = true; new ResizeObserver(resize).observe(cv); icons($('app')); title(); Art.load(() => { html = ''; chunks.clear(); miniStale = true; if (S) draw(true); icons(document.body); });
  // 公開ページの更新時に進行を引き継ぐ
  const hot = window.claude?.hot; hot?.snapshot?.(() => { if (S) persist(); return { save: S ? (S.tut ? tutSave : saved) : null }; }); hot?.ready?.(d => { const s = d?.save && Sim.load(d.save); if (s && !S) enter(s); });
  requestAnimationFrame(frame);
  window.__game = { get S() { return S; }, cam, look, draw, set speed(v) { speed = v; } }; // テスト用
})();
