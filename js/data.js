// ゲームバランスの数値はすべてここに集約する。
const DATA = {
  W: 96, H: 72, THRONE: [48, 14], DAY: 100, // DAY: 1日の秒数
  DIG: 3, FILL: 5, IMP: 60, // 掘る・埋める(1マスごと)、インプの値段
  DIFF: {
    // 本編は normal(自由世界)だけ。easy はチュートリアル用。hard は旧記録の読込用
    easy: { name: 'チュートリアル', hp: .75, atk: .8, gold: 420 },
    normal: { name: '自由世界', hp: 1, atk: 1, gold: 320 },
    hard: { name: '魔界級', hp: 1.3, atk: 1.2, gold: 260 },
  },
  // 魔物。中身は末尾の KIN(系統ごとの表)から組み立てる
  MON: {},
  KIN: {},
  OBJ: {
    spike:  { tab: 'trap', name: 'トゲ床', cost: 35, lv: 1, dmg: 15, cd: 2.2, desc: '踏んだ侵入者を突き刺す。' },
    door:   { tab: 'trap', name: '鉄の扉', cost: 50, lv: 1, hp: 130, desc: '壊されるまで侵入者を止める。魔物は通れる。' },
    swamp:  { tab: 'trap', name: '毒沼', cost: 55, lv: 2, dmg: 5, slow: .5, desc: '足を遅くし、毒で削り続ける。' },
    chain:  { tab: 'trap', name: '呪縛陣', cost: 90, lv: 4, dmg: 10, cd: 6, stun: 2, desc: '2秒縛る。転移の詠唱も止める。' },
    ward:   { tab: 'trap', name: '封魔柱', cost: 110, lv: 5, r: 6, desc: '6マス以内での転移逃走を封じる。' },
    flame:  { tab: 'trap', name: '業火の口', cost: 130, lv: 6, dmg: 36, cd: 4, aoe: 1.6, desc: '周囲1.6マスを焼く爆炎。' },
    chest:  { tab: 'room', name: '宝箱', cost: 60, lv: 1, desc: '豪華にするほど冒険者を呼ぶ餌。中身は自動で補充。' },
    nest:   { tab: 'room', name: '巣穴', cost: 70, lv: 1, desc: '魔物枠を3増やす。強化でさらに+2。' },
    prison: { tab: 'room', name: '牢獄', cost: 90, lv: 2, desc: '方針「捕獲」で3人まで収容。身代金か、しもべに。' },
    altar:  { tab: 'room', name: '魔力炉', cost: 100, lv: 3, desc: '最大魔素+20、魔素が湧き続ける。' },
    grave:  { tab: 'room', name: '墓地', cost: 100, lv: 4, desc: '討伐5人ごとに骸骨兵が無料で生まれる。' },
    spring: { tab: 'room', name: '癒しの泉', cost: 110, lv: 5, desc: '3マス以内の魔物と魔王を癒す。' },
    banner: { tab: 'room', name: '魔王の軍旗', cost: 160, lv: 6, desc: '3マス以内の魔物の攻撃+25%。' },
    candle: { tab: 'room', name: '髑髏の燭台', cost: 45, lv: 1, charm: 6, desc: '城の魔力+6。魔力が高いほど志願者が来る。' },
    gargoyle: { tab: 'room', name: 'ガーゴイル像', cost: 90, lv: 2, charm: 12, desc: '城の魔力+12。違う調度を隣に並べると魔力が増す。' },
    ritual: { tab: 'room', name: '儀式の台', cost: 160, lv: 4, charm: 20, desc: '城の魔力+20。' },
    portrait: { tab: 'room', name: '魔王の肖像', cost: 240, lv: 7, charm: 30, desc: '城の魔力+30。' },
    abyssorb: { tab: 'room', name: '深淵の水晶', cost: 380, lv: 10, charm: 46, desc: '城の魔力+46。強い魔物ほど惹かれて来る。' },
    cache:  { tab: 'wild', name: '眠れる秘宝', cost: 0, lv: 99, desc: '魔王か配下が触れると手に入る。' },
    den:    { tab: 'wild', name: '魔物の巣', cost: 0, lv: 99, desc: '主を従えれば、魔物が生まれ続ける。' },
  },
  // 宝箱の豪華さ 1〜3
  CHEST: { name: ['質素な宝箱', '立派な宝箱', '豪華な宝箱'], loot: [40, 100, 240], pull: [12, 32, 80] },
  // cost: 隊の編成費 / lv: この脅威度から現れる
  HERO: {
    villager: { name: '村の若者', cost: 1, lv: 0, hp: 42, atk: 6, def: 0, rate: 1, range: 1.15, spd: 1.5, gold: 13, xp: 4 },
    warrior:  { name: '戦士', cost: 1.8, lv: 4, hp: 85, atk: 11, def: 2, rate: 1, range: 1.15, spd: 1.4, gold: 19, xp: 7 },
    thief:    { name: '盗賊', cost: 1.8, lv: 8, hp: 55, atk: 9, def: 0, rate: .7, range: 1.15, spd: 2.3, gold: 22, xp: 7, desc: '宝箱を狙い、罠を解除する' },
    archer:   { name: '狩人', cost: 2.2, lv: 10, hp: 60, atk: 12, def: 0, rate: 1.1, range: 4, spd: 1.5, gold: 22, xp: 8 },
    priest:   { name: '僧侶', cost: 2.8, lv: 20, hp: 80, atk: 6, def: 1, rate: 1.4, range: 3, spd: 1.3, gold: 28, xp: 11, desc: '仲間を回復する' },
    mage:     { name: '魔術師', cost: 3, lv: 25, hp: 65, atk: 22, def: 0, rate: 1.6, range: 4, spd: 1.3, aoe: .9, gold: 30, xp: 11 },
    sapper:   { name: '坑夫', cost: 3, lv: 35, hp: 120, atk: 14, def: 3, rate: 1.1, range: 1.15, spd: 1.3, gold: 30, xp: 11, desc: '岩壁を掘り抜いて近道する' },
    knight:   { name: '聖騎士', cost: 4.2, lv: 45, hp: 240, atk: 22, def: 7, rate: 1.1, range: 1.15, spd: 1.2, gold: 42, xp: 17 },
    soldier:  { name: '王国兵', army: 1, cost: 2, lv: 0, hp: 95, atk: 12, def: 3, rate: 1, range: 1.15, spd: 1.35, gold: 18, xp: 8, desc: '隊列を組んで玉座へ進軍する' },
    merchant: { name: '旅の商人', trade: 1, cost: 9, lv: 0, hp: 60, atk: 0, def: 0, rate: 9, range: 0, spd: 1.4, gold: 60, xp: 6, desc: '危険度が低いと商いに来る' },
    captain:  { name: '騎士団長ガルド', boss: 1, hp: 420, atk: 24, def: 5, rate: 1.1, range: 1.3, spd: 1.1, gold: 120, xp: 45 },
    sage:     { name: '大賢者メルナ', boss: 1, hp: 620, atk: 38, def: 4, rate: 1.7, range: 4.2, spd: 1.1, aoe: 1.3, gold: 200, xp: 80 },
    slayer:   { name: '竜殺しヴォルク', boss: 1, hp: 1200, atk: 60, def: 9, rate: 1.2, range: 1.4, spd: 1.2, aoe: .9, gold: 320, xp: 130 },
    brave:    { name: '伝説の勇者', boss: 1, hp: 1900, atk: 72, def: 11, rate: .9, range: 1.5, spd: 1.35, aoe: .9, gold: 800, xp: 300, desc: '半分まで削ると覚醒する' },
  },
  // 危険度がこの値を超えると名のある英雄が動く
  BOSS: [[25, 'captain'], [45, 'sage'], [70, 'slayer'], [95, 'brave']],
  TIER: [[0, '平穏'], [15, '警戒'], [35, '討伐対象'], [60, '王国の脅威'], [85, '人類の敵']],
  SPELL: {
    fire:   { name: '獄炎', mana: 20, cd: 1.5, aim: 1, r: 1.7, desc: '狙った場所を焼く' },
    fear:   { name: '威圧', mana: 25, cd: 8, aim: 0, r: 3.2, desc: '魔王の周囲を3秒すくませる' },
    summon: { name: '眷属召喚', mana: 30, cd: 6, aim: 1, r: .8, desc: '骸骨兵3体を一時召喚' },
    eye:    { name: '魔眼', mana: 20, cd: 2, aim: 1, r: 7, desc: '霧の向こうを見通す' },
    heal:   { name: '闇の癒し', mana: 25, cd: 5, aim: 1, r: 2.6, desc: '範囲内の味方を45%回復' },
  },
  KING: { hp: 240, atk: 20, def: 3, rate: .75, range: 1.9, arc: .4, spd: 3.2, mana: 100, regen: .5 },
  // 天然ダンジョン。mouth は地上への裂け目を持つもの
  LAIR: [
    { k: 'slime', boss: 'poisonslime', name: '粘液の洞', x: 31, y: 17, r: 4, n: 4, lv: 1, loot: 90 },
    { k: 'goblin', boss: 'goblingeneral', name: 'ゴブリン集落', x: 70, y: 15, r: 5, n: 5, lv: 2, loot: 150, mouth: 1 },
    { k: 'bat', boss: 'vampire', name: 'こうもり風穴', x: 14, y: 21, r: 5, n: 5, lv: 3, loot: 200, mouth: 1 },
    { k: 'skeleton', boss: 'lich', name: '忘れられた墓所', x: 47, y: 36, r: 5, n: 5, lv: 4, loot: 280 },
    { k: 'orc', boss: 'orcgeneral', name: 'オークの岩砦', x: 78, y: 38, r: 5, n: 5, lv: 5, loot: 360 },
    { k: 'warlock', boss: 'necromancer', name: '魔女の地下庵', x: 18, y: 48, r: 5, n: 4, lv: 5, loot: 420 },
    { k: 'minotaur', boss: 'minogeneral', name: '牛頭の大迷宮', x: 67, y: 57, r: 7, n: 3, lv: 5, loot: 650, maze: 1 },
    { k: 'dragon', boss: 'blackdragon', name: '竜の寝床', x: 40, y: 62, r: 6, n: 3, lv: 5, loot: 1200 },
  ],
  // チュートリアルの手順。gold/mana は足りなければ補う下限、tab/tool/hit は画面で光らせる場所
  TUT: [
    { id: 'move', text: 'まずは歩いてみよう。{move}で魔王を動かす' },
    { id: 'dig', text: '「工事」の「掘る」で、左の金色の鉱脈まで岩をなぞろう。1マス3Gでインプが掘る', tab: 'work', tool: 'dig', gold: 30 },
    { id: 'trap', text: '「罠」のトゲ床を選び、入口から玉座への道に置こう', tab: 'trap', tool: 'spike', gold: 60 },
    { id: 'hire', text: '「魔物」のゴブリンを雇い、道に立たせよう', tab: 'mon', tool: 'goblin', hit: '[data-fam=goblin]', gold: 90 },
    { id: 'guest', text: '村人が迷い込んだ。近づいて相手の方を向き、{atk}で攻撃しよう', hit: '#atk' },
    { id: 'fire', text: '戦士が来た。「獄炎」を選び、敵のいる場所をタップしよう', hit: '[data-spell=fire]', mana: 40 },
    { id: 'power', text: '魔王が成長した。上の「力を得る」から能力を選ぼう', hit: '#power' },
    { id: 'chest', text: '「施設」の宝箱を床に置こう。豪華なほど冒険者を呼び寄せる餌になる', tab: 'room', tool: 'chest', gold: 90 },
    { id: 'party', text: '宝の噂で冒険者が来た。弱ると逃げたり転移したりする。迎え撃とう' },
    { id: 'gate', text: '入口の門をタップして、幅を狭めるか閉鎖してみよう。来る人数を抑えられる', hit: '[data-act=gate]' },
    { id: 'lair', text: '左の「？」は天然ダンジョンの気配。そこまで掘り進めて道をつなごう', tab: 'work', tool: 'dig', gold: 30 },
    { id: 'tame', text: '洞窟のスライムを{atk}で弱らせ、印が出たらタップして「隷属」させよう', hit: '[data-act=tame]', mana: 70 },
    { id: 'policy', text: '最後に「情勢」で方針を「捕獲」か「追い払う」に変えてみよう。殺しすぎると危険度が上がる', tab: 'info', hit: '[data-k=capture]' },
  ],
  POLICY: {
    kill:    { name: '討伐', desc: '倒して全て奪う。報酬は多いが危険度が大きく上がる。' },
    capture: { name: '捕獲', desc: '倒した者を牢獄へ。空きがなければ討伐になる。' },
    spare:   { name: '追い払う', desc: '逃げる者は追わない。落とし物を得て、名声が広まる。' },
  },
  GOAL: {
    conquer: { name: '世界征服', desc: '危険度95で現れる伝説の勇者を倒す' },
    under:   { name: '地底の覇王', desc: '8つの天然ダンジョンをすべて支配する' },
    famed:   { name: '世界一の大迷宮', desc: '名声を300にする' },
    rich:    { name: '黄金郷', desc: '10,000Gを蓄える' },
  },
  PERK: {
    khp:  { name: '不滅の肉体', desc: '魔王の最大体力 +25%' },
    katk: { name: '破壊の爪', desc: '魔王の攻撃力 +30%' },
    kspd: { name: '影走り', desc: '魔王の移動と攻撃速度 +12%' },
    leech:{ name: '魂喰らい', desc: '魔王が与えた傷の12%を吸収' },
    mana: { name: '深淵の器', desc: '最大魔素 +30、回復 +25%' },
    spell:{ name: '禁呪の理', desc: '獄炎の威力と闇の癒し +30%' },
    matk: { name: '狂戦の号令', desc: '魔物の攻撃力 +12%' },
    mhp:  { name: '魔獣の血脈', desc: '魔物の体力 +15%' },
    trap: { name: '悪意の設計', desc: '罠の威力 +18%' },
    cap:  { name: '軍団長', desc: '魔物枠 +2' },
    gold: { name: '強欲', desc: '討伐報酬 +20%' },
    core: { name: '玉座の結界', desc: '魔王核の最大耐久 +120' },
  },
};
// ---------- 魔物の系統表 ----------
// 各系統は下位から上位の順。[キー, 名前, 費用, 解放Lv, 枠, 体力, 攻撃, 防御, 説明, 特性]。base は系統に共通の値。
// 特性: dot[毒・炎の威力/秒, 秒] slow[秒] stun[確率, 秒] leech[吸収率] revive[蘇生時の体力率] regen[毎秒の回復率]
//       aura{r, atk} 周囲の味方の攻撃上昇 / heal{r, n, cd} 味方を回復 / call{k, n, cd, t} 配下を召喚 / split{k, n} 倒れると分裂 / shot 飛び道具の見た目
Object.assign(DATA.KIN, {
  goblin: { name: 'ゴブリン', base: { rate: .8, range: 1.15, spd: 2, ag: 5 }, list: [
    ['goblin', 'ゴブリン', 60, 1, 1, 60, 12, 1, '攻撃的で広く追いかける。'],
    ['highgoblin', 'ハイゴブリン', 95, 3, 1, 95, 17, 2, '鍛えられた戦士。足も速い。', { spd: 2.3 }],
    ['goblinmage', '魔導ゴブリン', 145, 6, 1, 75, 22, 1, '離れて火球を投げる。', { range: 3.8, rate: 1.3, aoe: .8, shot: 'fire' }],
    ['goblingeneral', 'ゴブリンジェネラル', 230, 10, 1, 210, 27, 5, '号令で周りの味方を奮い立たせる。', { aura: { r: 3, atk: .15 } }],
    ['goblinking', 'ゴブリンキング', 430, 15, 2, 430, 42, 7, '戦いになると手下を呼び寄せる王。', { aura: { r: 3, atk: .2 }, call: { k: 'goblin', n: 2, cd: 14, t: 14 } }],
    ['goblinlord', 'ゴブリンロード', 850, 21, 3, 820, 68, 10, 'すべてのゴブリンの頂点。精鋭を率いる。', { aura: { r: 4, atk: .3 }, call: { k: 'highgoblin', n: 3, cd: 13, t: 14 } }],
  ] },
  slime: { name: 'スライム', base: { rate: 1, range: 1.15, spd: 1.3, ag: 3 }, list: [
    ['slime', 'スライム', 40, 1, 1, 75, 6, 1, '安くて丈夫。足止め役に。'],
    ['poisonslime', 'ポイズンスライム', 75, 3, 1, 110, 8, 1, '触れた相手を毒で蝕む。', { dot: [4, 4] }],
    ['metalslime', 'メタルスライム', 130, 6, 1, 120, 9, 14, '鋼の体が刃をはじく。'],
    ['magmaslime', 'マグマスライム', 210, 10, 1, 230, 20, 4, '灼けた体で周囲ごと焼く。', { aoe: .9, dot: [8, 3] }],
    ['kingslime', 'キングスライム', 380, 14, 2, 620, 30, 5, '倒れると3匹に分裂する。', { split: { k: 'slime', n: 3 } }],
    ['emperorslime', 'スライムエンペラー', 760, 20, 3, 1300, 52, 9, '傷がふさがり続け、倒れても分裂する。', { regen: .015, split: { k: 'poisonslime', n: 4 } }],
  ] },
  wolf: { name: '魔狼', base: { rate: .7, range: 1.15, spd: 3, ag: 7 }, list: [
    ['direwolf', '魔狼', 85, 3, 1, 75, 14, 1, '俊足で逃げる者を追い詰める。'],
    ['shadowwolf', 'シャドウウルフ', 135, 6, 1, 110, 21, 2, '影のように駆け、鋭く噛む。', { spd: 3.6 }],
    ['hellhound', 'ヘルハウンド', 210, 9, 1, 170, 26, 3, '炎の牙で相手を燃やす。', { dot: [7, 3] }],
    ['frostwolf', 'フロストウルフ', 270, 12, 1, 220, 32, 4, '凍える牙で足を鈍らせる。', { slow: 2 }],
    ['cerberus', 'ケルベロス', 540, 17, 2, 560, 54, 8, '三つの首で周囲をまとめて噛み焼く。', { aoe: 1, dot: [12, 3] }],
    ['fenrir', 'フェンリル', 1000, 23, 3, 1050, 92, 12, '神をも喰らう氷狼。', { aoe: 1, slow: 2.5 }],
  ] },
  spider: { name: '大蜘蛛', base: { rate: 1, range: 1.15, spd: 1.7, ag: 4, slow: 1.2 }, list: [
    ['spider', '大蜘蛛', 80, 4, 1, 80, 11, 2, '糸を絡めて足を遅くする。'],
    ['venomspider', '毒蜘蛛', 125, 6, 1, 105, 14, 2, '糸と猛毒で弱らせる。', { dot: [6, 4] }],
    ['ironspider', '鉄甲蜘蛛', 190, 9, 1, 230, 18, 10, '硬い甲殻で通路をふさぐ。'],
    ['arachne', 'アラクネ', 310, 13, 1, 240, 34, 5, '離れて糸を放ち、時に縛り上げる。', { range: 3.6, rate: 1.2, stun: [.2, 1], shot: 'web' }],
    ['queenspider', '女王蜘蛛', 560, 18, 2, 600, 44, 8, '子蜘蛛を次々に生み出す。', { dot: [10, 4], call: { k: 'spider', n: 3, cd: 11, t: 13 } }],
    ['abyssspider', '奈落の女帝', 1000, 24, 3, 1150, 80, 14, '奈落から這い出た、毒と糸の女帝。', { aoe: 1, dot: [18, 4], stun: [.2, 1] }],
  ] },
  skeleton: { name: '不死者', base: { rate: 1, range: 1.15, spd: 1.6, ag: 4, revive: .5 }, list: [
    ['skeleton', 'スケルトン', 90, 4, 1, 80, 14, 3, '倒されても戦闘中に一度だけ蘇る。'],
    ['skelarcher', 'スケルトンアーチャー', 130, 6, 1, 75, 17, 2, '離れた敵を矢で射抜く。', { range: 4, rate: 1.1, ag: 5, shot: 'arrow' }],
    ['skelknight', 'スケルトンナイト', 190, 9, 1, 190, 22, 8, '盾を構えた堅い前衛。'],
    ['lich', 'リッチ', 320, 13, 1, 150, 36, 3, '骸骨を呼び出しながら呪弾を放つ。', { range: 4, rate: 1.4, ag: 5, aoe: .9, shot: 'dark', call: { k: 'skeleton', n: 2, cd: 14, t: 14 } }],
    ['deathknight', 'デスナイト', 520, 17, 2, 560, 58, 13, '命を奪う魔剣を振るう黒騎士。', { leech: .15 }],
    ['undeadking', '不死王', 950, 23, 3, 850, 84, 12, '死者の軍勢を統べる王。', { range: 4, rate: 1.4, ag: 5, aoe: 1.2, revive: .8, shot: 'dark', call: { k: 'skelknight', n: 2, cd: 15, t: 15 } }],
  ] },
  bat: { name: '吸血鬼', base: { rate: .55, range: 1.15, spd: 3.4, ag: 8, leech: .35 }, list: [
    ['bat', '吸血コウモリ', 95, 5, 1, 55, 11, 0, '素早く盗賊を追う。攻撃で体力を吸う。'],
    ['bigbat', 'ジャイアントバット', 140, 7, 1, 110, 16, 1, '大きな翼で広く見張る。'],
    ['eyebat', '魔眼コウモリ', 200, 10, 1, 100, 18, 1, '一つ目でにらみ、敵をすくませる。', { stun: [.18, .9] }],
    ['vampire', 'ヴァンパイア', 340, 14, 1, 240, 30, 5, '血を糧に戦い続ける夜の貴族。', { spd: 2.6 }],
    ['vampirelord', 'ヴァンパイアロード', 560, 18, 2, 480, 46, 8, 'コウモリの群れを従える。', { spd: 2.7, call: { k: 'bat', n: 2, cd: 12, t: 14 } }],
    ['trueancestor', '真祖', 980, 24, 3, 850, 72, 11, '吸血鬼の始まり。一帯の血をすする。', { spd: 2.8, leech: .5, aoe: .9 }],
  ] },
  orc: { name: 'オーク', base: { rate: 1.2, range: 1.15, spd: 1.4, ag: 4 }, list: [
    ['orc', 'オーク', 150, 7, 1, 210, 20, 5, '頑丈な前衛。通路の要。'],
    ['highorc', 'ハイオーク', 215, 9, 1, 300, 28, 7, '一回り大きな歴戦の兵。'],
    ['orcshaman', 'オークシャーマン', 260, 12, 1, 200, 22, 4, '祈りで近くの味方を癒す。', { range: 3.2, rate: 1.4, shot: 'spirit', heal: { r: 3.5, n: 26, cd: 3 } }],
    ['orcgeneral', 'オークジェネラル', 390, 15, 2, 480, 42, 10, '軍勢を鼓舞する歴戦の将。', { aura: { r: 3, atk: .15 } }],
    ['orcking', 'オークキング', 620, 19, 2, 850, 62, 12, '兵を呼び集める豪腕の王。', { aura: { r: 3, atk: .2 }, call: { k: 'orc', n: 2, cd: 16, t: 14 } }],
    ['orclord', 'オークロード', 1050, 24, 3, 1400, 90, 16, '一振りで隊列を薙ぎ払う覇者。', { aoe: 1, aura: { r: 4, atk: .3 } }],
  ] },
  warlock: { name: '魔術師', base: { rate: 1.4, range: 4, spd: 1.4, ag: 5, aoe: .9, shot: 'dark' }, list: [
    ['warlock', 'ダークメイジ', 170, 9, 1, 75, 26, 1, '遠くから範囲魔法。扉越しにも撃てる。'],
    ['pyromancer', '炎術師', 240, 11, 1, 90, 32, 1, '消えない炎で焼き続ける。', { dot: [10, 3], shot: 'fire' }],
    ['icewitch', '氷結の魔女', 290, 13, 1, 95, 30, 1, '氷の魔法で足を凍らせる。', { slow: 2.5, shot: 'ice' }],
    ['necromancer', '死霊術師', 390, 16, 1, 130, 36, 2, '骸骨を呼び、盾にして戦う。', { call: { k: 'skeleton', n: 2, cd: 12, t: 14 } }],
    ['archmage', '大魔導師', 600, 20, 2, 210, 62, 3, '広い範囲を吹き飛ばす大魔法。', { range: 4.6, aoe: 1.3, shot: 'fire' }],
    ['magusking', '魔導王', 1050, 25, 3, 400, 95, 6, '炎も氷も雷も操る魔法の極致。', { range: 5, aoe: 1.6, slow: 1.5, stun: [.15, 1], shot: 'ice' }],
  ] },
  minotaur: { name: '牛頭', base: { rate: 1.3, range: 1.3, spd: 1.7, ag: 5, aoe: 1 }, list: [
    ['minotaur', 'ミノタウロス', 320, 13, 2, 420, 48, 8, '斧のなぎ払いで周囲をまとめて攻撃。'],
    ['redminotaur', '赤角のミノタウロス', 440, 15, 2, 520, 66, 8, '怒り狂い、速く重い斧を振るう。', { rate: 1.15, spd: 2 }],
    ['armorminotaur', '重装ミノタウロス', 540, 17, 2, 760, 58, 18, '全身を鎧で固めた動く城壁。', { spd: 1.4 }],
    ['minogeneral', 'ミノタウロスジェネラル', 760, 20, 3, 980, 82, 14, '牛頭の軍を率いる将。', { aura: { r: 3, atk: .15 } }],
    ['minoking', 'ミノタウロスキング', 1050, 24, 3, 1300, 108, 16, '地を割る一撃で敵をよろめかせる王。', { aura: { r: 3, atk: .2 }, stun: [.2, 1] }],
    ['gozu', '牛頭大王', 1600, 28, 4, 2100, 150, 20, '大迷宮の真の主。', { aoe: 1.4, stun: [.25, 1.2] }],
  ] },
  dragon: { name: '竜', base: { rate: 1.7, range: 3.2, spd: 1.2, ag: 5, aoe: 1.5, shot: 'breath' }, list: [
    ['babydragon', '幼竜', 260, 11, 1, 240, 28, 5, '小さくても炎を吐く竜の子。', { range: 2.6, rate: 1.5, spd: 1.6, aoe: .8, shot: 'fire' }],
    ['wyvern', 'ワイバーン', 460, 15, 2, 460, 46, 7, '翼で素早く駆けつける飛竜。', { range: 2.6, spd: 2.8, ag: 8, aoe: 1, shot: 'fire' }],
    ['dragon', 'ドラゴン', 700, 18, 4, 900, 70, 12, '炎の息で一帯を焼き払う守護者。'],
    ['icedragon', '氷竜', 1000, 22, 4, 1100, 86, 13, '凍てつく息で軍勢の足を止める。', { slow: 2, shot: 'ice' }],
    ['blackdragon', '黒竜', 1400, 26, 5, 1500, 115, 16, '浴びた者を蝕む黒炎を吐く。', { dot: [16, 3], shot: 'dark' }],
    ['dragonking', '竜王', 2400, 32, 6, 2600, 170, 22, '世界を焼く、すべての竜の王。', { aoe: 2, aura: { r: 4, atk: .2 } }],
  ] },
});
for (const f in DATA.KIN) DATA.KIN[f].list.forEach(([k, name, cost, lv, cap, hp, atk, def, desc, x], n, l) => { DATA.MON[k] = { name, cost, lv, cap, hp, atk, def, desc, ...DATA.KIN[f].base, ...x, fam: f, rank: n + 1, up: l[n + 1]?.[0] }; });
// 合体でだけ生まれる種。a と b は素材の系統
DATA.FUSE = [
  ['goblin', 'wolf', 'gobrider', { name: 'ゴブリンライダー', cost: 420, cap: 1, hp: 260, atk: 36, def: 5, rate: .7, range: 1.15, spd: 3.2, ag: 8, desc: '狼を駆る突撃兵。逃げる者を許さない。' }],
  ['slime', 'skeleton', 'gelbone', { name: '骸スライム', cost: 440, cap: 1, hp: 420, atk: 24, def: 6, rate: 1, range: 1.15, spd: 1.4, ag: 4, revive: .8, regen: .01, desc: '骨を取り込んだ粘液。倒れても蘇る。' }],
  ['slime', 'warlock', 'starslime', { name: '星喰いスライム', cost: 480, cap: 1, hp: 380, atk: 40, def: 4, rate: 1.3, range: 3.4, spd: 1.3, ag: 5, aoe: 1.2, slow: 1.5, shot: 'dark', desc: '星の魔法を操る、夜空色の粘液。' }],
  ['spider', 'warlock', 'webwitch', { name: '呪糸の魔女', cost: 520, cap: 1, hp: 260, atk: 46, def: 4, rate: 1.2, range: 4.2, spd: 1.7, ag: 6, aoe: 1.1, slow: 2, stun: [.2, 1], shot: 'web', desc: '呪いの糸を遠くまで張り巡らせる。' }],
  ['wolf', 'bat', 'chimera', { name: 'キマイラ', cost: 760, cap: 2, hp: 640, atk: 62, def: 8, rate: .8, range: 1.15, spd: 3, ag: 8, aoe: 1, leech: .15, dot: [10, 3], desc: '翼といくつもの頭を持つ合成獣。' }],
  ['orc', 'minotaur', 'ogre', { name: '鬼神', cost: 900, cap: 2, hp: 980, atk: 86, def: 14, rate: 1.2, range: 1.3, spd: 1.8, ag: 5, aoe: 1.1, stun: [.2, 1], desc: '二本角の荒ぶる鬼。拳ひとつで隊列を崩す。' }],
  ['bat', 'dragon', 'nightwing', { name: '夜翼竜', cost: 1050, cap: 3, hp: 860, atk: 82, def: 9, rate: 1.4, range: 2.8, spd: 3, ag: 8, aoe: 1.2, leech: .2, shot: 'dark', desc: '夜空を裂く、血を好む竜。' }],
  ['skeleton', 'dragon', 'bonedragon', { name: 'ドラゴンゾンビ', cost: 1250, cap: 4, hp: 1250, atk: 98, def: 13, rate: 1.7, range: 3.2, spd: 1.1, ag: 5, aoe: 1.5, revive: .5, dot: [14, 4], shot: 'dark', desc: '死してなお腐敗の息を吐く竜。' }],
];
for (const [a, , k, d] of DATA.FUSE) DATA.MON[k] = { ...d, lv: 99, hide: 1, rank: 4, fam: 'fuse', kin: a };
// 贈り物。系統ごとに好物が違う(好物は効果2倍)
DATA.GIFT = {
  meat: { name: '骨付き肉', cost: 30 }, honey: { name: '蜂蜜菓子', cost: 25 }, wine: { name: '真紅の葡萄酒', cost: 45 }, bone: { name: '古の骨', cost: 35 },
  gem: { name: '光る石', cost: 40 }, book: { name: '禁書', cost: 50 }, silk: { name: '月の絹', cost: 40 }, axe: { name: '黒鉄の武具', cost: 50 },
};
DATA.FAV = { goblin: 'axe', slime: 'honey', wolf: 'meat', spider: 'silk', skeleton: 'bone', bat: 'wine', orc: 'meat', warlock: 'book', minotaur: 'axe', dragon: 'gem', fallen: 'wine' };
// 探検先。need: 必要な戦力 / t: 秒 / gold / items: 見つかる品 / n: 品数 / mon: 魔物に出会う確率
DATA.TRIP = {
  hill: { name: '麓の村はずれ', lv: 1, need: 70, t: 45, gold: 50, items: ['honey', 'meat'], n: 1, mon: .15, xp: 12, desc: '小手調べに。' },
  mine: { name: '廃坑', lv: 3, need: 150, t: 60, gold: 120, items: ['gem', 'axe'], n: 2, mon: .15, xp: 20, desc: '金と石が眠る。' },
  wood: { name: '迷いの森', lv: 5, need: 280, t: 75, gold: 90, items: ['silk', 'honey', 'meat'], n: 3, mon: .5, xp: 30, desc: '魔物と出会いやすい。' },
  ruin: { name: '古代遺跡', lv: 8, need: 550, t: 90, gold: 280, items: ['book', 'bone', 'gem'], n: 3, mon: .3, xp: 48, desc: '禁書と財宝が残る。' },
  tomb: { name: '忘れられた王墓', lv: 12, need: 1000, t: 110, gold: 520, items: ['bone', 'wine', 'axe'], n: 4, mon: .4, xp: 75, desc: '死者の王が守る。' },
  peak: { name: '竜の霊峰', lv: 17, need: 1900, t: 130, gold: 1000, items: ['gem', 'wine', 'book'], n: 5, mon: .6, xp: 120, desc: '最も険しく、最も実り多い。' },
};
DATA.MON.fallen = { name: '闇堕ちの冒険者', hide: 1, cost: 120, lv: 99, cap: 1, hp: 110, atk: 16, def: 3, rate: 1, range: 1.15, spd: 1.8, ag: 5, desc: '捕虜を堕として得た忠実なしもべ。', rank: 1 };
if (typeof module !== 'undefined') module.exports = DATA;
