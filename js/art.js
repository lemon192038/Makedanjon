// すべての見た目を Canvas のベクター描画で作る(画像ファイル不要)。
// ユニットは 1マス=1.0 の座標系、足元が (0, .42)。
const Art = (() => {
  const INK = '#1a0d12', TAU = Math.PI * 2;
  let c, ow = 1; // ow: 輪郭線の太さ倍率(大きく描くとき細くする)
  const fs = (f, lw = .045) => { if (f) { c.fillStyle = f; c.fill(); } if (lw) { c.lineWidth = lw * ow; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(); } };
  const el = (x, y, rx, ry, f, lw, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry ?? rx, rot, 0, TAU); fs(f, lw); };
  const poly = (p, f, lw, open) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (!open) c.closePath(); fs(f, lw); };
  const box = (x, y, w, h, r, f, lw) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); fs(f, lw); };
  const line = (x1, y1, x2, y2, col, w) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = w + .05 * ow; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const eyes = (x, y, gap, r, col = INK) => { el(x - gap, y, r, r * 1.35, col, 0); el(x + gap, y, r, r * 1.35, col, 0); };
  const at = (x, y, rot, fn) => { c.save(); c.translate(x, y); c.rotate(rot); fn(); c.restore(); };

  const weapon = {
    sword: (l = .4, col = '#e8edf0') => { poly([-.035, 0, -.035, -l, 0, -l - .07, .035, -l, .035, 0], col, .035); box(-.1, -.03, .2, .05, .02, '#d9a441', .03); line(0, .03, 0, .09, '#6b3b22', .04); },
    fork: () => { line(0, .22, 0, -.3, '#9a6a3c', .035); for (const x of [-.08, 0, .08]) line(x, -.3, x, -.42, '#c9ced1', .025); line(-.08, -.3, .08, -.3, '#c9ced1', .025); },
    dagger: () => weapon.sword(.18),
    bow: () => { c.beginPath(); c.arc(-.1, -.05, .25, -1.2, 1.2); c.lineWidth = .08; c.strokeStyle = INK; c.stroke(); c.lineWidth = .04; c.strokeStyle = '#b0713a'; c.stroke(); line(-.01, -.28, -.01, .18, '#f4ead5', .01); },
    staff: (col = '#58c7d8') => { line(0, .25, 0, -.32, '#8a5a34', .04); el(0, -.38, .085, .085, col, .035); el(-.025, -.405, .025, .025, '#fff', 0); },
    pick: () => { line(0, .18, 0, -.28, '#9a6a3c', .045); c.beginPath(); c.moveTo(-.22, -.16); c.quadraticCurveTo(0, -.42, .22, -.16); c.quadraticCurveTo(0, -.3, -.22, -.16); fs('#aab3b8', .035); },
    axe: () => { line(0, .25, 0, -.35, '#7b4a2a', .05); c.beginPath(); c.moveTo(0, -.36); c.quadraticCurveTo(.26, -.44, .26, -.2); c.quadraticCurveTo(.2, -.08, 0, -.16); c.closePath(); fs('#c9ced1', .04); },
    club: () => { poly([-.03, .12, -.08, -.32, .08, -.32, .03, .12], '#8a5a34', .04); for (const [x, y] of [[-.07, -.24], [.07, -.2], [0, -.32]]) el(x, y, .025, .025, '#e9dfc9', .02); },
  };

  // 侵入者は共通の体型に装備を着せ替える
  const HERO = {
    villager: { body: '#7d9b4e', hair: '#8a4f2a', w: 'fork', hat: 'straw' },
    warrior:  { body: '#b4512f', hair: '#4b2a1c', w: 'sword', hat: 'helm', shield: '#8f979c' },
    thief:    { body: '#3f5a52', hair: '#2a3a35', w: 'dagger', hat: 'hood', hc: '#2f4740' },
    archer:   { body: '#4f7d3a', hair: '#d9a441', w: 'bow', hat: 'feather' },
    priest:   { body: '#f4efe2', hair: '#e2c178', w: 'staff', orb: '#f2c84b', hat: 'mitre' },
    mage:     { body: '#2f6f9a', hair: '#c9ced1', w: 'staff', hat: 'wizard', hc: '#2f6f9a' },
    sapper:   { body: '#c2872f', hair: '#6b3b22', w: 'pick', hat: 'miner' },
    knight:   { body: '#dfe5e8', hair: '#dfe5e8', w: 'sword', hat: 'full', shield: '#3f78b0' },
    soldier:  { body: '#8c2f3a', hair: '#4b2a1c', w: 'fork', hat: 'helm', shield: '#c9ced1' },
    merchant: { body: '#8a5fa0', hair: '#6b3b22', w: 'none', hat: 'feather', pack: 1 },
    captain:  { body: '#b33a2f', hair: '#c9ced1', w: 'sword', hat: 'full', plume: '#d8362a', shield: '#d9a441', cape: '#8c2420', s: 1.35 },
    sage:     { body: '#1f7d78', hair: '#f4efe2', w: 'staff', orb: '#7ef0d4', hat: 'wizard', hc: '#1f7d78', cape: '#155551', s: 1.35 },
    slayer:   { body: '#4a4f55', hair: '#a8321f', w: 'axe', hat: 'horn', cape: '#6b5a3c', s: 1.45 },
    brave:    { body: '#2f62b8', hair: '#f0c541', w: 'sword', hat: 'crown', cape: '#d8362a', shield: '#f0c541', s: 1.4 },
  };
  function hero(k, p) {
    const h = HERO[k], sk = '#f3c9a0', st = p.step;
    c.scale(h.s || 1, h.s || 1); if (h.s) c.translate(0, -.1);
    if (h.cape) { c.beginPath(); c.moveTo(-.16, -.02); c.quadraticCurveTo(-.36, .2, -.28 - st * .3, .38); c.lineTo(.22, .38); c.lineTo(.16, -.02); c.closePath(); fs(h.cape); }
    if (h.pack) { box(-.36, -.16, .28, .44, .08, '#b0713a'); line(-.35, .02, -.1, .02, '#6b3b22', .03); }
    el(-.09, .37 - Math.max(0, st), .07, .05, '#4a2c20'); el(.09, .37 - Math.max(0, -st), .07, .05, '#4a2c20');
    const robe = /priest|mage|sage/.test(k), w = robe ? .23 : .18;
    poly([-.13, .02, .13, .02, w, .33, -w, .33], h.body);
    if (!robe) box(-.165, .19, .33, .055, .01, '#4a2c20', .02); else poly([-.04, .04, .04, .04, .05, .32, -.05, .32], '#f0c541', .015);
    if (h.shield) { c.beginPath(); c.moveTo(-.3, .04); c.lineTo(-.08, .04); c.quadraticCurveTo(-.08, .26, -.19, .32); c.quadraticCurveTo(-.3, .26, -.3, .04); fs(h.shield); line(-.19, .1, -.19, .22, '#f4efe2', .025); line(-.24, .14, -.14, .14, '#f4efe2', .025); }
    el(0, -.13, .2, .185, sk);
    c.beginPath(); c.arc(0, -.15, .205, Math.PI * .95, Math.PI * 2.05); c.quadraticCurveTo(.1, -.21, 0, -.2); c.quadraticCurveTo(-.12, -.2, -.2, -.1); fs(h.hair);
    if (h.hat !== 'full') { eyes(.03, -.1, .07, .024); if (p.rage) eyes(.03, -.1, .07, .03, '#d8362a'); }
    const H = h.hat, hc = h.hc;
    if (H === 'straw') { el(0, -.24, .29, .07, '#e2c178'); c.beginPath(); c.ellipse(0, -.26, .15, .13, 0, Math.PI, TAU); fs('#e2c178'); line(-.14, -.255, .14, -.255, '#b0432a', .03); }
    if (H === 'helm') { c.beginPath(); c.arc(0, -.17, .215, Math.PI, TAU); c.closePath(); fs('#aab3b8'); line(0, -.37, 0, -.18, '#d9a441', .035); }
    if (H === 'horn') { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .17, -.24); c.quadraticCurveTo(s * .38, -.25, s * .34, -.47); c.quadraticCurveTo(s * .26, -.33, s * .12, -.33); c.closePath(); fs('#f1e6cf'); } c.beginPath(); c.arc(0, -.17, .215, Math.PI, TAU); c.closePath(); fs('#6d7378'); poly([-.12, -.02, .16, -.02, .02, .14], '#a8321f'); }
    if (H === 'hood') { c.beginPath(); c.arc(0, -.13, .235, Math.PI * .8, Math.PI * 2.2); c.quadraticCurveTo(.12, -.22, .02, -.22); c.quadraticCurveTo(-.12, -.22, -.19, .01); c.closePath(); fs(hc); box(-.17, -.05, .36, .1, .04, hc, .03); }
    if (H === 'feather') { poly([-.25, -.2, .27, -.2, .1, -.35, -.12, -.36], '#3c6130'); line(-.1, -.3, -.24, -.46, '#d8362a', .04); }
    if (H === 'mitre') { poly([-.17, -.22, .17, -.22, .16, -.4, 0, -.52, -.16, -.4], '#fffaf0'); line(0, -.44, 0, -.28, '#d9a441', .035); line(-.06, -.38, .06, -.38, '#d9a441', .035); }
    if (H === 'wizard') { el(0, -.23, .3, .07, hc); c.beginPath(); c.moveTo(-.18, -.25); c.quadraticCurveTo(-.05, -.45, -.12, -.6); c.quadraticCurveTo(.1, -.5, .18, -.25); c.closePath(); fs(hc); line(-.16, -.27, .16, -.27, '#f0c541', .035); }
    if (H === 'miner') { c.beginPath(); c.arc(0, -.18, .22, Math.PI, TAU); c.closePath(); fs('#e8b52f'); line(-.24, -.18, .24, -.18, '#e8b52f', .03); el(.02, -.3, .06, .06, '#fff7c9'); }
    if (H === 'full') { box(-.21, -.35, .42, .39, .15, '#dfe5e8'); box(-.13, -.16, .28, .07, .02, INK, 0); line(.01, -.1, .01, 0, INK, .01); if (h.plume) { c.beginPath(); c.moveTo(0, -.34); c.quadraticCurveTo(-.05, -.56, -.27, -.42); c.quadraticCurveTo(-.16, -.38, -.1, -.31); c.closePath(); fs(h.plume); } }
    if (H === 'crown') { poly([-.17, -.25, .17, -.25, .2, -.41, .09, -.33, 0, -.45, -.09, -.33, -.2, -.41], '#f0c541'); el(0, -.31, .03, .035, '#d8362a', .02); }
    if (h.w !== 'none') at(.23, .13, .15 + p.swing, () => weapon[h.w](h.w === 'staff' ? h.orb : undefined));
    el(.21, .14, .05, .05, sk, .035);
  }

  const MON = {
    imp(p) {
      c.scale(.72, .72); c.translate(0, .14);
      for (const s of [-1, 1]) poly([s * .1, .05, s * .34, -.14, s * .3, .16], '#7c2432');
      el(-.07, .37, .06, .045, '#7c2432'); el(.07, .37, .06, .045, '#7c2432'); el(0, .2, .14, .16, '#c4503f');
      for (const s of [-1, 1]) poly([s * .06, -.2, s * .2, -.4, s * .17, -.12], '#f1e6cf');
      el(0, -.06, .21, .18, '#d2604a'); eyes(.02, -.07, .08, .045, '#ffe9a0'); eyes(.03, -.065, .08, .018); c.beginPath(); c.arc(.03, .0, .06, .2, 2.8); fs(null, .025);
      at(.22, .14, -.2 + p.swing * 1.3, weapon.pick);
    },
    slime(p, v) {
      const q = Math.sin(p.t * 4) * .03, C = v.c || '#5fae5a';
      if (v.drip) for (const [x, y] of [[-.3, .34], [.31, .36], [.22, .4]]) el(x, y, .06, .035, C, .03);
      c.beginPath(); c.moveTo(-.3 - q, .38); c.bezierCurveTo(-.4, .05, -.18, -.18 + q, 0, -.2 + q); c.bezierCurveTo(.18, -.18 + q, .4, .05, .3 + q, .38); c.quadraticCurveTo(0, .44, -.3 - q, .38); fs(C);
      if (v.spots) for (const [x, y, r] of [[-.18, .22, .05], [.2, .26, .04], [-.02, .3, .035], [.17, .03, .03]]) el(x, y, r, r, v.spots, 0);
      if (v.shine) { poly([-.2, .28, -.05, -.1, .02, -.1, -.13, .3], '#ffffff70', 0); }
      el(-.13, .0, .06, .035, v.hi || '#c5edab', 0, -.6); eyes(.04, .13, .1, .04, v.eye); c.beginPath(); c.arc(.04, .2, .06, .2, 2.9); fs(null, .03);
      if (v.flame) for (const x of [-.14, .02, .16]) flameShape(x, -.06 + Math.abs(x) * .4, .55, p.t + x * 9);
      if (v.skull) { at(.0, .1, 0, () => { el(0, 0, .15, .13, '#f1e6cf', .025); box(-.07, .09, .14, .07, .02, '#f1e6cf', .02); eyes(0, 0, .065, .04); eyes(0, 0, .065, .015, '#8fe39a'); }); } if (v.stars) for (const [x, y] of [[-.17, .16], [.2, .13], [.07, -.08], [-.05, .31]]) poly([x, y - .055, x + .015, y - .015, x + .05, y, x + .015, y + .015, x, y + .055, x - .015, y + .015, x - .05, y, x - .015, y - .015], '#ffe9a0', 0);
      head(v, 0, -.17, .15);
    },
    goblin(p, v) {
      const C = v.c || '#7fa03e', big = v.bulk || 0; cape(v, .02, .28);
      el(-.09, .37, .07, .05, '#4d6b2c'); el(.09, .37, .07, .05, '#4d6b2c');
      poly([-.13 - big, .05, .13 + big, .05, .17 + big, .34, -.17 - big, .34], v.cloth || '#8a5a34'); if (v.plate) { box(-.13 - big, .06, .26 + big * 2, .15, .04, v.plate, .035); line(0, .08, 0, .19, INK, .002); } if (v.robe) line(-.02, .08, -.02, .33, v.robe, .03);
      for (const s of [-1, 1]) { poly([s * .14, -.12, s * .43, -.22, s * .17, .0], C); if (v.ring) el(s * .33, -.13, .03, .03, '#ffd24a', .02); if (v.pad) el(s * (.17 + big), .07, .085, .07, v.pad); }
      el(0, -.08, .21, .18, C); el(-.06, -.09, .05, .055, v.eye || '#ffe36b', .025); el(.1, -.09, .05, .055, v.eye || '#ffe36b', .025); eyes(.03, -.085, .08, .018);
      poly([-.04, .04, .0, -.02, .02, .04], '#fff', .015); poly([.07, .04, .1, -.02, .13, .04], '#fff', .015); if (v.scar) line(.06, -.17, .14, -.02, '#c4503f', .015); if (v.beard) poly([-.05, .07, .11, .07, .03, .2], v.beard, .03);
      head(v, 0, -.21, .17); hold(v, p, .24 + big, .14, 'club');
    },
    wolf(p, v) {
      const C = v.c || '#6d6670', D2 = v.c2 || '#4a444e', run = Math.sin(p.t * 9) * .02; if (v.big) c.translate(0, -.04); if (v.wings) for (const s of [-1, 1]) poly([-.05, .04, -.12 + s * .3, -.42, -.3 + s * .34, -.2, -.22 + s * .2, .0], v.wings);
      c.beginPath(); c.moveTo(-.2, .1); c.quadraticCurveTo(-.5, .02 + run, -.44, -.2 + run); c.quadraticCurveTo(-.34, -.06, -.16, .02); c.closePath(); fs(v.tail || C);
      for (const [x, y] of [[-.2, .36], [-.08, .39], [.1, .39], [.2, .36]]) { line(x, .2, x, y, D2, .07); }
      el(-.02, .14, .27, .16, C); poly([-.2, .02, -.12, -.08, -.06, .0, .02, -.09, .08, .0], D2, .035);
      const hd = (x, y, k) => at(x, y, k, () => { for (const s of [-1, 1]) poly([s * .05 + .01, -.1, s * .13, -.27, s * .16, -.06], C); el(0, 0, .16, .14, C); el(.09, .05, .1, .065, v.muz || '#9a929c', .03); el(.17, .02, .03, .025, INK, 0); eyes(.02, -.03, .065, .03, v.eye || '#ffd24a'); poly([.07, .09, .09, .15, .11, .09], '#fff', .012); });
      if (v.heads) { hd(.02, -.14, -.25); hd(.3, -.12, .2); } hd(.17, -.03, 0); if (v.rider) at(-.09, -.17, -.05, () => { c.scale(.72, .72); MON.goblin(p, { cloth: '#7a3b2c', arm: 'sword', helm: '#9a7a4a' }); }); if (v.collar) line(.04, .1, .22, .13, v.collar, .04);
      if (v.flame) for (const x of [-.2, -.08, .04]) flameShape(x, .0, .6, p.t + x * 7); if (v.ice) for (const [x, h] of [[-.17, .2], [-.05, .26], [.06, .18]]) poly([x - .05, .02, x, -h, x + .05, .02], '#cfeefa', .03);
      if (v.crown) crown(.17, -.2, .13, v.crown);
    },
    spider(p, v) {
      const C = v.c || '#4b3a4f', w = Math.sin(p.t * 6) * .02;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = .02 + i * .08, X = s * (.36 + (i % 2) * .06), k = (i % 2 ? w : -w) * 2; c.beginPath(); c.moveTo(s * .1, y + .06); c.lineTo(s * .27, y - .16 + k); c.lineTo(X, .24 + i * .045 + k); c.lineWidth = .085 * ow; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.lineWidth = .045; c.strokeStyle = v.leg || C; c.stroke(); }
      el(-.02, .07, .2, .2, C); if (v.mark) { poly([-.02, -.08, .05, .03, -.02, .12, -.09, .03], v.mark, .02); } if (v.plate) for (const y of [-.05, .03, .11]) { c.beginPath(); c.arc(-.02, y, .15, 3.5, 5.9); c.lineWidth = .05; c.strokeStyle = v.plate; c.stroke(); }
      if (v.woman) { poly([-.08, .1, .1, .1, .12, -.12, -.1, -.12], v.dress || '#8c2f4a'); el(.01, -.24, .13, .13, '#d8b9c6'); c.beginPath(); c.moveTo(-.14, -.1); c.bezierCurveTo(-.2, -.48, .22, -.48, .16, -.1); c.lineTo(.12, -.28); c.lineTo(-.1, -.28); c.closePath(); fs(v.hair || '#33202b'); eyes(.02, -.21, .05, .022, '#d8202a'); head(v, .01, -.35, .11); return; }
      el(.03, .22, .14, .12, C); for (const [x, y, r] of [[-.03, .2, .03], [.09, .2, .03], [-.02, .13, .018], [.08, .13, .018], [.03, .16, .02]]) el(x, y, r, r, v.eye || '#ff5a3c', 0); poly([-.03, .31, -.01, .4, .02, .31], '#f1e6cf', .02); poly([.05, .31, .08, .4, .1, .31], '#f1e6cf', .02); head(v, -.02, -.1, .13);
    },
    skeleton(p, v) {
      const B = v.c || '#f1e6cf'; cape(v, .0, .3); if (v.float) c.translate(0, Math.sin(p.t * 2.5) * .025 - .03);
      if (v.robe) { c.beginPath(); c.moveTo(-.12, -.02); c.quadraticCurveTo(-.2, .2, -.26, .38); c.lineTo(-.1, .33); c.lineTo(0, .4); c.lineTo(.1, .33); c.lineTo(.26, .38); c.quadraticCurveTo(.2, .2, .12, -.02); c.closePath(); fs(v.robe); line(0, .04, 0, .33, v.trim || '#d9a441', .025); }
      else { line(-.07, .22, -.09, .36, B, .05); line(.07, .22, .09, .36, B, .05); line(0, 0, 0, .22, B, .05); for (const y of [.06, .13]) line(-.12, y, .12, y, B, .035); line(-.1, .22, .1, .22, B, .05); line(-.13, .05, -.22, .18, B, .04); }
      if (v.plate) { poly([-.17, .0, .17, .0, .13, .26, -.13, .26], v.plate); line(0, .03, 0, .23, INK, .002); for (const s of [-1, 1]) el(s * .18, .03, .08, .07, v.plate); for (const s of [-1, 1]) line(s * .07, .27, s * .08, .36, v.plate, .07); }
      el(0, -.16, .2, .18, B); box(-.1, -.03, .2, .09, .03, B); eyes(.02, -.15, .085, .05); eyes(.02, -.15, .085, .022, v.eye || '#e0442f'); for (const x of [-.04, .02]) line(x, .0, x, .04, INK, .002);
      head(v, 0, -.3, .17); if (v.shield) { c.beginPath(); c.moveTo(-.34, .0); c.lineTo(-.12, .0); c.quadraticCurveTo(-.12, .24, -.23, .31); c.quadraticCurveTo(-.34, .24, -.34, .0); fs(v.shield); line(-.23, .05, -.23, .22, '#f1e6cf', .025); }
      hold(v, p, .24, .14, 'bone');
    },
    bat(p, v) {
      const f = Math.sin(p.t * 16) * .14, W1 = v.wing || '#7a2f3f', C = v.c || '#5a2734'; c.translate(0, -.12 + Math.sin(p.t * 5) * .04);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .1, 0); c.quadraticCurveTo(s * .25, -.3 + f, s * .47, -.16 + f); c.quadraticCurveTo(s * .4, 0, s * .38, .12 + f); c.quadraticCurveTo(s * .3, .03, s * .24, .16); c.quadraticCurveTo(s * .18, .08, s * .1, .14); c.closePath(); fs(W1); }
      for (const s of [-1, 1]) poly([s * .04, -.12, s * .15, -.3, s * .17, -.06], C); el(0, .02, .17, .17, C); if (v.fur) el(0, .1, .1, .08, v.fur, .02);
      if (v.cyclops) { el(.02, .0, .11, .11, '#f6efe0', .03); el(.03, .0, .06, .065, v.cyclops, 0); el(.03, .0, .025, .045, INK, 0); } else { eyes(.02, 0, .065, .035, '#ffd24a'); poly([-.03, .08, 0, .16, .02, .08], '#fff', .015); poly([.05, .08, .07, .16, .1, .08], '#fff', .015); }
    },
    vampire(p, v) {
      const f = Math.sin(p.t * 3) * .03; if (v.wings) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .1, .05); c.quadraticCurveTo(s * .28, -.4 + f, s * .52, -.3 + f); c.quadraticCurveTo(s * .44, -.1, s * .44, .06 + f); c.quadraticCurveTo(s * .33, -.02, s * .26, .14); c.closePath(); fs(v.wings); }
      cape({ cape: v.cape || '#3a1626' }, -.02, .3); for (const s of [-1, 1]) line(s * .06, .26, s * .07, .36, '#1f1420', .07);
      poly([-.13, .02, .13, .02, .14, .28, -.14, .28], v.coat || '#2b1a24'); poly([-.045, .02, .045, .02, 0, .18], '#f6efe0', .02); el(0, .06, .03, .03, '#d8202a', .015);
      for (const s of [-1, 1]) { poly([s * .05, .04, s * .22, -.12, s * .2, .06], v.coat || '#2b1a24'); poly([s * .15, -.17, s * .26, -.23, s * .17, -.08], '#e6d3d8', .03); } el(0, -.15, .17, .16, '#e6d3d8');
      c.beginPath(); c.moveTo(-.18, -.1); c.bezierCurveTo(-.24, -.4, .24, -.4, .18, -.1); c.lineTo(.12, -.22); c.lineTo(.02, -.17); c.lineTo(-.08, -.23); c.closePath(); fs(v.hair || '#e8e2e6'); eyes(.02, -.12, .06, .026, '#d8202a'); poly([-.02, -.05, 0, .0, .015, -.05], '#fff', .01); poly([.04, -.05, .055, .0, .07, -.05], '#fff', .01); head(v, 0, -.32, .14); hold(v, p, .23, .12);
    },
    orc(p, v) {
      const C = v.c || '#6f9461', D2 = v.c2 || '#5f7f54'; cape(v, .0, .36);
      el(-.13, .37, .09, .06, '#4a3a2a'); el(.13, .37, .09, .06, '#4a3a2a');
      poly([-.24, -.02, .24, -.02, .24, .33, -.24, .33], D2); poly([-.24, .16, .24, .16, .26, .34, -.26, .34], v.cloth || '#7b4a2a'); if (v.plate) { poly([-.24, -.02, .24, -.02, .2, .19, -.2, .19], v.plate); line(0, .02, 0, .16, INK, .002); } else poly([-.24, -.02, -.1, -.02, .24, .2, .16, .22], '#8f979c'); if (v.pad) for (const s of [-1, 1]) { el(s * .25, .0, .1, .08, v.pad); poly([s * .22, -.06, s * .3, -.18, s * .32, -.03], '#f1e6cf', .025); }
      el(0, -.16, .22, .19, C); line(-.13, -.23, -.02, -.19, INK, .01); line(.19, -.23, .08, -.19, INK, .01); eyes(.03, -.15, .08, .028, v.eye || '#e0442f'); if (v.paint) { line(-.14, -.1, -.05, -.08, v.paint, .025); line(.12, -.08, .19, -.1, v.paint, .025); }
      if (v.oni) for (const s of [-1, 1]) poly([s * .06, -.31, s * .2, -.54, s * .19, -.24], v.oni);
      box(-.1, -.06, .25, .07, .03, D2, .03); poly([-.09, -.03, -.06, -.14, -.03, -.03], '#f1e6cf', .025); poly([.08, -.03, .11, -.14, .14, -.03], '#f1e6cf', .025);
      if (v.bone) for (const x of [-.12, 0, .12]) line(x, -.02, x, .06, '#f1e6cf', .03); head(v, 0, -.31, .18); hold(v, p, .3, .12, 'axe');
    },
    warlock(p, v) {
      const y = Math.sin(p.t * 2.5) * .025, R = v.robe || '#5b2b52', H = v.hood || '#743a68'; c.translate(0, y); cape(v, -.02, .34);
      c.beginPath(); c.moveTo(-.12, -.05); c.quadraticCurveTo(-.2, .2, -.28, .38); c.lineTo(-.12, .32); c.lineTo(0, .4); c.lineTo(.12, .32); c.lineTo(.28, .38); c.quadraticCurveTo(.2, .2, .12, -.05); c.closePath(); fs(R); if (v.trim) { line(0, .06, 0, .34, v.trim, .035); el(0, .1, .04, .04, v.trim, .02); }
      if (v.face) { el(.01, -.13, .16, .15, v.face); c.beginPath(); c.moveTo(-.18, .04); c.bezierCurveTo(-.24, -.4, .24, -.4, .19, .04); c.lineTo(.12, -.2); c.lineTo(-.09, -.2); c.closePath(); fs(v.hair || '#dfe9ee'); eyes(.03, -.1, .06, .026, v.eye || '#2f8f98'); }
      else { c.beginPath(); c.moveTo(-.23, .02); c.quadraticCurveTo(-.27, -.3, .03, -.42); c.quadraticCurveTo(.27, -.28, .23, .02); c.quadraticCurveTo(0, .12, -.23, .02); fs(H); if (v.skull) { el(.02, -.11, .14, .13, '#f1e6cf', .025); eyes(.03, -.11, .055, .035); eyes(.03, -.11, .055, .015, '#8fe39a'); } else { el(.02, -.11, .15, .14, '#1a0d12', 0); eyes(.03, -.11, .06, .032, v.eye || '#ff9a3d'); } if (v.beard) poly([-.08, -.01, .13, -.01, .03, .2], v.beard, .03); }
      head(v, .01, v.face ? -.27 : -.3, .17); hold(v, p, .27, .12, 'staff'); if (v.orbs) for (let i = 0; i < 3; i++) { const a = p.t * 1.6 + i * 2.09; el(Math.cos(a) * .4, -.05 + Math.sin(a) * .13, .05, .05, v.orbs[i], .025); }
    },
    minotaur(p, v) {
      const C = v.c || '#8a4a30', D2 = v.c2 || '#7a3d28', HN = v.horn || '#f1e6cf'; c.translate(0, -.08); c.scale(1.2, 1.2); cape(v, -.03, .36);
      el(-.12, .37, .08, .05, '#2e1a14'); el(.12, .37, .08, .05, '#2e1a14');
      poly([-.27, -.05, .27, -.05, .19, .34, -.19, .34], C); poly([-.19, .2, .19, .2, .21, .35, -.21, .35], v.cloth || '#4a2c20'); if (v.plate) { poly([-.27, -.05, .27, -.05, .2, .2, -.2, .2], v.plate); line(0, 0, 0, .17, INK, .002); for (const s of [-1, 1]) el(s * .26, -.02, .1, .08, v.plate); } el(0, .22, .05, .05, '#d9a441', .03);
      for (const s of [-1, 1]) { const k = v.long ? .1 : 0; c.beginPath(); c.moveTo(s * .13, -.24); c.quadraticCurveTo(s * (.42 + k), -.2, s * (.38 + k), -.47 - k); c.quadraticCurveTo(s * .27, -.32, s * .1, -.34); c.closePath(); fs(HN); }
      el(0, -.17, .19, .18, D2); eyes(.02, -.2, .08, .028, v.eye || '#ffd24a'); el(.02, -.07, .13, .08, v.muz || '#c58a6a'); eyes(.02, -.07, .05, .017); c.beginPath(); c.arc(.02, -.02, .045, 0, Math.PI); c.lineWidth = .025; c.strokeStyle = '#d9a441'; c.stroke(); if (v.mane) poly([-.12, -.32, -.06, -.42, 0, -.35, .07, -.43, .12, -.31], v.mane, .03);
      head(v, 0, -.32, .13); at(.31, .1, .25 + p.swing, () => { c.scale(1.25, 1.25); (weapon[v.arm] || weapon.axe)(); });
    },
    dragon(p, v) {
      const f = Math.sin(p.t * 3) * .06, C = v.c || '#b32f24', C2 = v.c2 || '#c43a2b', WG = v.wing || '#d97a2c', HN = v.horn || '#f1e6cf'; c.translate(0, -.22); c.scale(1.6, 1.6); const w = v.wide || 1;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .1, .02); c.quadraticCurveTo(s * .25 * w, -.32 * w + f, s * .5 * w, -.3 * w + f); c.lineTo(s * .44 * w, -.02 + f); c.lineTo(s * .34, -.05); c.lineTo(s * .3, .12); c.lineTo(s * .2, .05); c.closePath(); fs(WG); }
      c.beginPath(); c.moveTo(-.12, .28); c.quadraticCurveTo(-.42, .38, -.45, .14); c.quadraticCurveTo(-.32, .26, -.12, .16); fs(C); if (v.spike) for (const [x, y] of [[-.4, .24], [-.3, .28], [-.21, .24]]) poly([x - .03, y, x - .02, y - .1, x + .04, y], v.spike, .02);
      if (v.slim) el(0, .16, .14, .18, C); else el(0, .18, .2, .2, C); el(0, .21, v.slim ? .08 : .12, .15, v.belly || '#f0c27a', .02);
      el(-.13, .36, .08, .045, v.foot || '#8c2420'); el(.13, .36, .08, .045, v.foot || '#8c2420');
      for (const s of [-1, 1]) { const h = v.long ? .14 : v.baby ? -.1 : 0; poly([s * .06, -.2, s * (.2 + h * .5), -.4 - h, s * .15, -.13], HN); if (v.four) poly([s * .12, -.14, s * .32, -.24, s * .16, -.06], HN, .03); }
      if (v.baby) c.scale(1.15, 1.15); el(0, -.1, .17, .15, C2); el(.03, -.03, .13, .085, C2); eyes(.03, -.13, .08, v.baby ? .042 : .032, v.eye || '#ffe36b'); eyes(.03, -.125, .08, v.baby ? .02 : .013); eyes(.04, -.04, .035, .012);
      poly([-.03, .03, -.01, .08, .01, .035], '#fff', .012); poly([.08, .03, .1, .08, .12, .03], '#fff', .012); if (v.crown) crown(0, -.22, .12, v.crown);
    },
  };
  // ---------- 上位種の装い ----------
  function cape(v, y, w) { if (!v.cape) return; c.beginPath(); c.moveTo(-.13, y); c.quadraticCurveTo(-w - .06, .18, -w, .4); c.lineTo(-w * .45, .36); c.lineTo(0, .41); c.lineTo(w * .45, .36); c.lineTo(w, .4); c.quadraticCurveTo(w + .06, .18, .13, y); c.closePath(); fs(v.cape); if (v.fur) for (let i = -2; i < 3; i++) el(i * .08, y + .02, .055, .045, v.fur, .02); }
  function crown(x, y, w, col = '#ffd24a') { poly([x - w, y + .03, x - w - .02, y - .13, x - w * .45, y - .05, x, y - .17, x + w * .45, y - .05, x + w + .02, y - .13, x + w, y + .03], col, .035); el(x, y - .03, .026, .03, '#d8202a', .015); for (const s of [-1, 1]) el(x + s * w * .6, y - .01, .016, .016, '#7ee0ea', 0); }
  function head(v, x, y, w) {
    if (v.helm) { c.beginPath(); c.moveTo(x - w - .03, y + .1); c.quadraticCurveTo(x - w, y - .1, x, y - .1); c.quadraticCurveTo(x + w, y - .1, x + w + .03, y + .1); c.quadraticCurveTo(x, y + .03, x - w - .03, y + .1); fs(v.helm); if (v.plume) { c.beginPath(); c.moveTo(x, y - .08); c.quadraticCurveTo(x - .04, y - .27, x - .26, y - .16); c.quadraticCurveTo(x - .14, y - .12, x - .08, y - .04); c.closePath(); fs(v.plume, .035); } if (v.horns) for (const s of [-1, 1]) poly([x + s * w * .7, y - .03, x + s * (w + .14), y - .2, x + s * (w + .02), y + .05], v.horns, .035); }
    if (v.hat) { el(x, y + .04, w + .12, .05, v.hat); c.beginPath(); c.moveTo(x - w * .75, y + .02); c.quadraticCurveTo(x - .02, y - .12, x - .1, y - .3); c.quadraticCurveTo(x + .1, y - .18, x + w * .75, y + .02); c.closePath(); fs(v.hat); line(x - w * .6, y, x + w * .6, y, v.band || '#ffd24a', .03); }
    if (v.feather) for (const [a, col] of [[-.5, v.feather], [0, '#f1e6cf'], [.5, v.feather]]) at(x, y + .02, a, () => { c.beginPath(); c.ellipse(0, -.14, .04, .13, 0, 0, TAU); fs(col, .03); });
    if (v.crown) crown(x, y, w, v.crown); if (v.halo) { c.beginPath(); c.ellipse(x, y - .2, .15, .045, 0, 0, TAU); c.lineWidth = .035; c.strokeStyle = v.halo; c.stroke(); }
  }
  function hold(v, p, x, y, def) {
    const k = v.arm || def; if (!k) return; const S1 = v.steel;
    at(x, y, (k === 'staff' || k === 'bow' ? .1 : .2) + p.swing * (k === 'staff' ? .5 : 1), () => { if (v.armS) c.scale(v.armS, v.armS); if (k === 'staff') weapon.staff(v.gem || '#ff7a3d'); else if (k === 'bone') weapon.sword(.33, '#b9b2a2'); else if (k === 'sword') weapon.sword(.4, S1); else if (k === 'great') { c.scale(1.35, 1.25); weapon.sword(.42, S1); } else weapon[k](); });
  }
  const GF = { meat() { line(.12, .12, .34, .34, '#f1e6cf', .09); el(.37, .3, .06, .06, '#f1e6cf'); el(.3, .37, .06, .06, '#f1e6cf'); el(-.08, -.08, .3, .24, '#b5532f', .05, .7); el(-.14, -.16, .1, .05, '#e6946a', 0, .7); }, honey() { poly([-.28, -.1, .28, -.1, .24, .36, -.24, .36], '#ffb52e'); box(-.32, -.26, .64, .17, .05, '#f1e6cf'); el(0, .13, .1, .1, '#fff0c0', .02); }, wine() { box(-.07, -.42, .14, .26, .03, '#4c1420'); box(-.17, -.18, .34, .58, .08, '#7c1a30'); box(-.17, .02, .34, .2, .01, '#f1e6cf', .02); }, bone() { at(0, 0, .8, () => { line(-.24, 0, .24, 0, '#f1e6cf', .12); for (const s of [-1, 1]) for (const t of [-1, 1]) el(s * .28, t * .08, .09, .09, '#f1e6cf'); }); }, gem() { poly([-.2, -.26, .2, -.26, .38, -.04, 0, .38, -.38, -.04], '#3fb6d0'); poly([-.2, -.26, .2, -.26, .1, -.04, -.1, -.04], '#cff6fb', .02); }, book() { box(-.3, -.36, .6, .74, .05, '#4b2a86'); box(-.22, -.36, .06, .74, 0, '#2b1550', .01); el(.07, 0, .13, .13, '#ffd24a'); el(.07, 0, .05, .08, INK, 0); }, silk() { el(0, -.18, .34, .12, '#cfd8f0'); poly([-.34, -.18, .34, -.18, .3, .3, .1, .2, -.08, .36, -.3, .24], '#aebbe6'); line(-.12, -.05, -.12, .2, '#f3f6ff', .03); }, axe() { at(-.04, .18, .6, () => { c.scale(1.35, 1.35); weapon.axe(); }); }, trip() { line(-.2, .4, -.2, -.36, '#8a5a34', .07); poly([-.2, -.36, .34, -.2, -.2, 0], '#2f8f98'); el(.2, .32, .08, .06, '#d9a441', .03); el(.0, .37, .06, .04, '#d9a441', .03); }, guest() { box(-.34, -.24, .68, .48, .04, '#f1e6cf'); poly([-.34, -.24, 0, .06, .34, -.24], '#dccdb0'); el(0, .06, .1, .1, '#a3182c', .03); } };
  // 種ごとの装い: [描き方, 大きさ, 色と装備]。glow は足元の気配
  const G = '#ffd24a', IR = '#aab3b8', KIN = {
    slime: ['slime', 1, {}], poisonslime: ['slime', 1.02, { c: '#8a4fa8', hi: '#e0b8f0', spots: '#c9f06a', drip: 1 }], metalslime: ['slime', .98, { c: '#b4c0c8', hi: '#ffffff', shine: 1 }], magmaslime: ['slime', 1.12, { c: '#d8502a', hi: '#ffd9a0', spots: '#ffb23d', flame: 1, eye: '#4a0d08' }], kingslime: ['slime', 1.4, { c: '#4a90c8', hi: '#cfeefa', crown: G }], emperorslime: ['slime', 1.6, { c: '#c23a6a', hi: '#ffd0e0', crown: G, spots: '#f08ab0', drip: 1, glow: '#ff7aa0' }],
    goblin: ['goblin', 1, {}], highgoblin: ['goblin', 1.08, { c: '#6b9440', cloth: '#7a3b2c', plate: '#9a7a4a', scar: 1, arm: 'sword', helm: '#9a7a4a' }], goblinmage: ['goblin', 1.02, { c: '#7da86a', cloth: '#3d4f8c', robe: G, hat: '#3d4f8c', arm: 'staff', gem: '#ff7a3d' }], goblingeneral: ['goblin', 1.2, { c: '#5f8a3a', bulk: .03, cloth: '#5a2734', plate: IR, pad: IR, helm: IR, plume: '#d8202a', cape: '#a3182c', arm: 'great' }], goblinking: ['goblin', 1.36, { c: '#6f9a34', bulk: .06, cloth: '#7c2432', ring: 1, crown: G, cape: '#7c2432', fur: '#f1e6cf', beard: '#e9dfc9', arm: 'axe', eye: '#ffb23d' }], goblinlord: ['goblin', 1.5, { c: '#4a7a4a', bulk: .06, cloth: '#2b1a24', plate: '#3d3444', pad: '#3d3444', ring: 1, crown: '#ff9a3d', cape: '#2b1238', fur: '#b98ad8', arm: 'great', steel: '#d86ae0', eye: '#ff5a3c', scar: 1, glow: '#b05ae0' }],
    direwolf: ['wolf', 1, {}], shadowwolf: ['wolf', 1.05, { c: '#3a3350', c2: '#241f36', muz: '#5a5276', eye: '#d86ae0' }], hellhound: ['wolf', 1.12, { c: '#5a2420', c2: '#2e1210', muz: '#8c3a2c', eye: '#ffe36b', flame: 1 }], frostwolf: ['wolf', 1.15, { c: '#b9d3e2', c2: '#7fa6bf', muz: '#eef6fa', eye: '#2f8f98', ice: 1 }], cerberus: ['wolf', 1.38, { c: '#443036', c2: '#241a1e', muz: '#6e4a50', eye: '#ff5a3c', heads: 1, collar: '#d9a441' }], fenrir: ['wolf', 1.6, { c: '#e6edf2', c2: '#8fb2cc', muz: '#ffffff', eye: '#3aa0ff', ice: 1, collar: '#aab3b8', glow: '#7ee0ea', big: 1 }],
    spider: ['spider', 1, {}], venomspider: ['spider', 1.02, { c: '#5c7a2c', leg: '#3f5620', mark: '#d86ae0', eye: '#ffe36b' }], ironspider: ['spider', 1.15, { c: '#6b747c', leg: '#4a5158', plate: '#c9ced1' }], arachne: ['spider', 1.2, { c: '#4a2a4a', leg: '#331d36', woman: 1, dress: '#8c2f4a' }], queenspider: ['spider', 1.38, { c: '#7c2432', leg: '#4c121c', mark: G, crown: G, eye: '#ffe36b' }], abyssspider: ['spider', 1.55, { c: '#241433', leg: '#170c22', woman: 1, dress: '#4b2a86', hair: '#d8c9f0', crown: '#b05ae0', glow: '#b05ae0' }],
    skeleton: ['skeleton', 1, {}], skelarcher: ['skeleton', 1, { arm: 'bow', hat: '#4d6b2c', band: '#d8202a' }], skelknight: ['skeleton', 1.1, { plate: '#8f979c', helm: '#8f979c', shield: '#3d4f8c', arm: 'sword' }], lich: ['skeleton', 1.12, { robe: '#2f3f5c', trim: '#7ee0ea', eye: '#7ee0ea', arm: 'staff', gem: '#7ee0ea', float: 1, horns: 0, crown: '#8f979c' }], deathknight: ['skeleton', 1.32, { c: '#cfc6b4', plate: '#2f2a38', helm: '#2f2a38', horns: '#6b5a7a', plume: '#7c2432', cape: '#4c0914', arm: 'great', steel: '#d8202a', eye: '#ff5a3c' }], undeadking: ['skeleton', 1.48, { robe: '#3a1238', trim: G, cape: '#22102e', fur: '#8f979c', crown: G, eye: '#8fe39a', arm: 'staff', gem: '#8fe39a', armS: 1.2, float: 1, glow: '#8fe39a' }],
    bat: ['bat', 1, {}], bigbat: ['bat', 1.3, { c: '#4a3a34', wing: '#6b5246', fur: '#a88a72' }], eyebat: ['bat', 1.1, { c: '#3d3a6b', wing: '#5a55a0', cyclops: '#d8202a' }], vampire: ['vampire', 1.1, {}], vampirelord: ['vampire', 1.28, { cape: '#7c1020', coat: '#3d1420', hair: '#33202b', wings: '#5a1826', arm: 'sword', steel: '#d8202a' }], trueancestor: ['vampire', 1.45, { cape: '#1c0f1e', coat: '#5c0f1e', hair: '#ffe9a0', wings: '#2b1238', crown: '#d8202a', glow: '#d8202a' }],
    orc: ['orc', 1, {}], highorc: ['orc', 1.12, { c: '#7d8f4a', c2: '#66763a', paint: '#d8202a', helm: '#8f979c', cloth: '#5a2f1c' }], orcshaman: ['orc', 1.06, { c: '#6f8f86', c2: '#547068', cloth: '#7a5a34', feather: '#d8502a', bone: 1, paint: '#f1e6cf', arm: 'staff', gem: '#8fe39a', eye: '#8fe39a' }], orcgeneral: ['orc', 1.26, { c: '#5f8452', plate: '#6b747c', pad: '#6b747c', helm: '#6b747c', plume: '#d8202a', cape: '#7c2432', armS: 1.2 }], orcking: ['orc', 1.42, { c: '#4f7a4f', cloth: '#7c2432', pad: '#d9a441', crown: G, cape: '#a3182c', fur: '#f1e6cf', armS: 1.3 }], orclord: ['orc', 1.58, { c: '#8a4a42', c2: '#6e3832', plate: '#2f2a38', pad: '#2f2a38', crown: '#ff5a3c', cape: '#22101a', fur: '#8f979c', eye: G, arm: 'great', steel: '#ff9a3d', glow: '#ff5a3c' }],
    warlock: ['warlock', 1, {}], pyromancer: ['warlock', 1.03, { robe: '#a3341c', hood: '#c4502a', trim: G, gem: '#ff5a3c', eye: '#ffe36b' }], icewitch: ['warlock', 1.05, { robe: '#3a7fa8', face: '#f3e2e0', hair: '#dff2fa', hat: '#2c5f86', band: '#cfeefa', gem: '#9fe2ee' }], necromancer: ['warlock', 1.08, { robe: '#26322c', hood: '#34453c', skull: 1, trim: '#8fe39a', gem: '#8fe39a' }], archmage: ['warlock', 1.18, { robe: '#3a3f8c', hood: '#4b52b0', trim: G, hat: '#3a3f8c', beard: '#f1eee8', cape: '#22265c', eye: '#7ee0ea', gem: '#7ee0ea', armS: 1.15 }], magusking: ['warlock', 1.34, { robe: '#22142e', hood: '#3a1f4c', trim: G, crown: G, cape: '#5c1a5c', fur: '#e6d3f0', eye: '#ff7aff', gem: '#ff7aff', armS: 1.25, orbs: ['#ff7a3d', '#9fe2ee', '#ffe36b'], glow: '#d86ae0' }],
    minotaur: ['minotaur', 1, {}], redminotaur: ['minotaur', 1.04, { c: '#a3341c', c2: '#8c2618', horn: '#d8202a', eye: '#fff', mane: '#ff9a3d', cloth: '#2e1a14' }], armorminotaur: ['minotaur', 1.12, { c: '#7a5a48', c2: '#5c4236', plate: '#8f979c', helm: '#8f979c' }], minogeneral: ['minotaur', 1.18, { c: '#5c4a5c', c2: '#46384a', plate: '#4a5a7a', cape: '#7c2432', helm: '#4a5a7a', plume: '#d8202a' }], minoking: ['minotaur', 1.28, { c: '#6b3a22', c2: '#54290f', cape: '#a3182c', fur: '#f1e6cf', crown: G, horn: '#ffd98a', long: 1, cloth: '#7c2432' }], gozu: ['minotaur', 1.45, { c: '#2f2a38', c2: '#221d2a', cape: '#4c0914', fur: '#ff9a3d', crown: '#ff5a3c', horn: '#ff9a3d', eye: '#ff5a3c', muz: '#5a5264', long: 1, glow: '#ff5a3c' }],
    babydragon: ['dragon', .62, { baby: 1, c: '#6aa84a', c2: '#7dbb58', wing: '#a8d86a', foot: '#4d7a34' }], wyvern: ['dragon', .82, { slim: 1, wide: 1.2, c: '#5a7a9a', c2: '#6b8cae', wing: '#8fa8c0', belly: '#dfe6ec', foot: '#3f5a74' }], dragon: ['dragon', 1, {}], icedragon: ['dragon', 1.06, { c: '#5fa8c8', c2: '#78bcd8', wing: '#cfeefa', belly: '#f3fbff', foot: '#3a7f9c', horn: '#e9f8ff', spike: '#e9f8ff', eye: '#fff' }], blackdragon: ['dragon', 1.14, { c: '#2b2430', c2: '#3a3140', wing: '#6b2a86', belly: '#7a6a86', foot: '#1c1720', horn: '#b98ad8', spike: '#b98ad8', eye: '#ff5a3c', four: 1 }], dragonking: ['dragon', 1.3, { c: '#c8902a', c2: '#e0aa3a', wing: '#a3182c', belly: '#fff0c0', foot: '#8c5f14', horn: '#fff6dc', spike: '#d8202a', eye: '#d8202a', four: 1, long: 1, wide: 1.1, crown: G, glow: G }],
    gobrider: ['wolf', 1.2, { rider: 1, collar: '#a3182c' }], gelbone: ['slime', 1.2, { c: '#7fc0a8', hi: '#e2fff2', skull: 1, drip: 1 }], starslime: ['slime', 1.2, { c: '#2c2a6b', hi: '#8f8ae0', stars: 1, eye: '#ffe9a0', glow: '#8f8ae0' }], webwitch: ['spider', 1.25, { c: '#3a4a3c', leg: '#26332a', woman: 1, dress: '#2f7a5c', hair: '#e9e4ea', hat: '#22302a', band: '#8fe39a' }], chimera: ['wolf', 1.4, { c: '#c98a3a', c2: '#7c4a1c', muz: '#f0d8a8', eye: '#d8202a', heads: 1, wings: '#7a2f3f', tail: '#5f9a4a' }], ogre: ['orc', 1.42, { c: '#c2412c', c2: '#9a2f20', cloth: '#d9a441', oni: '#f1e6cf', eye: G, bone: 1, arm: 'club', armS: 1.4, glow: '#ff5a3c' }], nightwing: ['dragon', .95, { slim: 1, wide: 1.2, c: '#3a2a5c', c2: '#4b3878', wing: '#8c2f5a', belly: '#c9a8d8', foot: '#22183a', horn: '#d8202a', eye: '#ff5a3c', long: 1 }], bonedragon: ['dragon', 1.12, { c: '#cfc6a8', c2: '#e3dabc', wing: '#5c6b4a', belly: '#4a4436', foot: '#8f8768', horn: '#8f8768', spike: '#8f8768', eye: '#8fe39a', four: 1, glow: '#8fe39a' }],
  };
  function king(p) {
    c.translate(0, -.14); c.scale(1.3, 1.3); const s0 = Math.sin(p.t * 2) * .02;
    c.beginPath(); c.moveTo(-.17, -.02); c.bezierCurveTo(-.4, .1, -.4 - s0, .3, -.36, .41); c.lineTo(-.2, .37); c.lineTo(-.08, .42); c.lineTo(.08, .37); c.lineTo(.2, .42); c.lineTo(.34, .38); c.bezierCurveTo(.4 + s0, .25, .36, .1, .17, -.02); c.closePath(); fs('#a3182c');
    poly([-.15, 0, .15, 0, .17, .36, -.17, .36], '#2b1a24'); poly([-.05, .02, .05, .02, .07, .35, -.07, .35], '#5c2436', .02); line(-.15, .2, .15, .2, '#d9a441', .035); el(0, .2, .045, .045, '#ff5a3c', .025);
    for (const s of [-1, 1]) { poly([s * .1, -.02, s * .34, -.1, s * .27, .1], '#3d2632'); c.beginPath(); c.moveTo(s * .08, -.28); c.bezierCurveTo(s * .3, -.24, s * .36, -.4, s * .26, -.58); c.bezierCurveTo(s * .24, -.42, s * .14, -.4, s * .04, -.36); c.closePath(); fs('#f1e6cf'); }
    for (const s of [-1, 1]) poly([s * .15, -.17, s * .31, -.24, s * .17, -.08], '#c9a7b8');
    el(0, -.16, .19, .18, '#d8b9c6');
    c.beginPath(); c.moveTo(-.2, -.1); c.bezierCurveTo(-.24, -.4, .24, -.4, .2, -.1); c.lineTo(.14, -.21); c.lineTo(.06, -.16); c.lineTo(0, -.24); c.lineTo(-.08, -.17); c.lineTo(-.14, -.21); c.closePath(); fs('#33202b');
    line(-.1, -.17, -.02, -.145, INK, .008); line(.14, -.17, .06, -.145, INK, .008); eyes(.02, -.11, .065, .027, '#d8202a');
    c.beginPath(); c.arc(.02, -.06, .05, .1, 2.6); fs(null, .022); poly([.05, -.03, .06, .015, .08, -.04], '#fff', .012);
    at(.27, .12, .1 + p.swing, () => { line(0, .22, 0, -.3, '#5c2436', .045); poly([-.08, -.3, 0, -.5, .08, -.3, 0, -.24], '#ff5a3c', .035); for (const s of [-1, 1]) poly([s * .03, -.24, s * .15, -.34, s * .1, -.18], '#d9a441', .03); });
    el(.25, .12, .05, .05, '#d8b9c6', .035);
  }

  // p: { t, moving, atk:0..1, face, hurt, stun, rage }
  // ---------- 魔物の絵(js/sprites.js) ----------
  // 読み込みが済むまではベクター描画を使う
  const PIC = {}, small = new Map();
  const PROP = {}, TEX = {}, FOG = '#0f0c14', fogCv = typeof document === 'undefined' ? null : document.createElement('canvas'); // 設備の絵と地形の質感(js/scenery.js)
  function load(done) {
    const jobs = []; if (typeof SPRITES !== 'undefined') for (const k in SPRITES) jobs.push([PIC, k, SPRITES[k]]); if (typeof PROPS !== 'undefined') { for (const k in PROPS) jobs.push([PROP, k, PROPS[k]]); for (const k in TILES) jobs.push([TEX, k, [TILES[k]]]); }
    let n = jobs.length; if (!n) return done?.();
    for (const [to, k, [src, l, t, w, h]] of jobs) { const m = new Image(); m.onload = m.onerror = () => { if (m.naturalWidth) to[k] = w ? { m, l, t, w, h } : m; if (!--n) done?.(); }; m.src = 'data:image/webp;base64,' + src; }
  }
  function prop(k, x = 0, y = 0, sx = 1, sy = sx < 0 ? -sx : sx) { const s = PROP[k]; if (!s) return; c.save(); c.translate(x, y); c.scale(sx, sy); const T = c.getTransform(); c.drawImage(shrink(k, Math.hypot(T.c, T.d) * s.h, PROP), s.l, s.t, s.w, s.h); c.restore(); }
  function fire(x, y, s, t) { // 揺らめく炎。2枚を重ねて明るさを変える
    if (!PROP.fire) return flameShape(x, y, s, t);
    c.save(); c.translate(x, y); c.transform(1, 0, Math.sin(t * 7) * .1, 1, 0, 0); prop('fire', 0, 0, s * .62, s * (.62 + Math.sin(t * 11) * .06)); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .4 + Math.sin(t * 13) * .15; c.transform(1, 0, Math.sin(t * 9 + 2) * .14, 1, 0, 0); prop('fire', 0, 0, -s * .5, s * (.55 + Math.sin(t * 8 + 1) * .08)); c.restore();
  }
  function shrink(k, px, from = PIC) { // 表示の大きさに合わせて縮めた絵を使い回す(縮小のざらつきと負荷を防ぐ)
    const m = from[k].m, H = m.naturalHeight; if (px >= H * .8) return m; const q = Math.ceil(Math.log(Math.max(12, px)) / .16), key = k + ':' + q; let v = small.get(key); if (v) return v; if (small.size > 420) small.delete(small.keys().next().value);
    const h = Math.min(H, Math.round(Math.exp(q * .16))), w = Math.max(1, Math.round(m.naturalWidth * h / H)); v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, w, h); small.set(key, v); return v;
  }
  function picture(k, q, atk) {
    const s = PIC[k], fam = KIN[k]?.[0], fly = fam === 'bat', soft = fam === 'slime', b = Math.sin(q.t * (soft ? 4 : 2.4)) * (soft ? .035 : .012); c.translate(0, .42 + (fly ? -.12 + Math.sin(q.t * 5) * .04 : 0)); c.rotate(atk * .16);
    c.scale((fly ? 1 - Math.abs(Math.sin(q.t * 9)) * .16 : 1 - b) + atk * .05, 1 + b); const T = c.getTransform(); c.drawImage(shrink(k, Math.hypot(T.c, T.d) * s.h), s.l, s.t, s.w, s.h);
  }
  function unit(ctx, k, x, y, s, p = {}) {
    c = ctx; ow = p.ow || 1; const t = p.t || 0, moving = p.moving, step = moving ? Math.sin(t * 12) * .05 : 0;
    const V = KIN[k]; c.save(); c.translate(x, y); c.scale(s, s);
    if (V?.[2].glow && !p.noShadow && !PIC[k]) { c.globalAlpha *= .35 + Math.sin(t * 3) * .08; el(0, .4, .46 * V[1], .18 * V[1], V[2].glow, 0); c.globalAlpha = p.alpha ?? 1; }
    if (!p.noShadow) { c.globalAlpha *= .35; el(0, .4, k === 'king' || HERO[k]?.s ? .34 : (V?.[0] === 'dragon' ? .5 : .24) * (V ? V[1] : 1), .08, '#000', 0); c.globalAlpha = p.alpha ?? 1; }
    c.scale(p.face < 0 ? -1 : 1, 1); if (V) { c.translate(0, .42 * (1 - V[1])); c.scale(V[1], V[1]); } if (p.lead && !(V?.[1] > 1.1)) c.scale(1.3, 1.3); c.translate((p.atk || 0) * .12, moving ? -Math.abs(Math.sin(t * 12)) * .05 : 0);
    if (moving) c.rotate(Math.sin(t * 12) * .05);
    const q = { t, step, swing: (p.atk || 0) * 1.3, rage: p.rage };
    if (PIC[k]) picture(k, q, p.atk || 0); else if (k === 'king') king(q); else (HERO[k] ? hero(k, q) : V ? MON[V[0]](q, V[2]) : MON[k](q));
    c.restore(); ow = 1;
  }

  // ---------- 設置物 ----------
  const flameShape = (x, y, s, t) => { const w = Math.sin(t * 9 + x * 5) * .03; for (const [q, col] of [[1, '#e0442f'], [.68, '#ff9a3d'], [.38, '#ffe9a0']]) { c.beginPath(); c.moveTo(x - .12 * s * q, y); c.quadraticCurveTo(x - .17 * s * q, y - .16 * s * q, x + w, y - .38 * s * q); c.quadraticCurveTo(x + .17 * s * q, y - .16 * s * q, x + .12 * s * q, y); c.quadraticCurveTo(x, y + .06 * s, x - .12 * s * q, y); fs(col, 0); } };
  const OBJ = {
    prison() { box(-.42, -.4, .84, .84, .05, '#3a2c30'); el(0, .05, .13, .13, '#f3c9a0'); poly([-.14, .16, .14, .16, .18, .4, -.18, .4], '#8f979c'); for (const x of [-.32, -.16, 0, .16, .32]) line(x, -.36, x, .4, '#aab3b8', .035); line(-.4, -.36, .4, -.36, '#7b838a', .06); line(-.4, .4, .4, .4, '#7b838a', .06); },
    grave() { el(0, .34, .38, .1, '#4a3a2a'); c.beginPath(); c.moveTo(-.24, .34); c.lineTo(-.24, -.1); c.arc(0, -.12, .24, Math.PI, TAU); c.lineTo(.24, .34); c.closePath(); fs('#8f979c'); line(0, -.24, 0, .08, '#5d656c', .05); line(-.1, -.13, .1, -.13, '#5d656c', .05); el(-.3, .3, .07, .05, '#5fae5a', .025); },
    ward(p) { poly([-.2, .4, .2, .4, .13, -.3, 0, -.44, -.13, -.3], '#5b5360'); const g = .06 + Math.sin(p.t * 3) * .015; for (const y of [-.2, .02, .24]) el(0, y, g, g, p.off ? '#4e4650' : '#ff7a4a', .025); },
    candle(p) { box(-.24, .28, .48, .12, .03, '#4a3a3e'); el(0, .16, .19, .17, '#f1e6cf'); eyes(0, .16, .075, .045); box(-.08, -.16, .16, .18, .03, '#e9dfc9'); flameShape(0, -.14, .85, p.t); },
    gargoyle(p) { box(-.3, .24, .6, .17, .03, '#5b5f68'); for (const s of [-1, 1]) { poly([s * .1, .04, s * .44, -.34, s * .4, .1, s * .2, .2], '#7d838e'); poly([s * .06, -.24, s * .2, -.44, s * .17, -.16], '#8f96a2'); } poly([-.17, -.02, .17, -.02, .2, .26, -.2, .26], '#8f96a2'); el(0, -.14, .17, .15, '#9aa1ad'); eyes(0, -.14, .07, .03, '#ff5a3c'); line(-.05, -.04, .05, -.04, INK, .01); },
    ritual(p) { poly([-.4, .4, .4, .4, .3, .08, -.3, .08], '#4a2a35'); el(0, .06, .33, .12, '#6b3b48'); const g = Math.sin(p.t * 3) * .03; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 2.513 - 1.57; c.lineTo(Math.cos(a) * .24, .06 + Math.sin(a) * .085); } c.lineWidth = .025; c.strokeStyle = '#ff5a3c'; c.stroke(); el(0, -.2 + g, .11, .13, '#d86ae0'); for (const x of [-.32, .32]) { box(x - .04, -.1, .08, .2, .02, '#e9dfc9', .03); flameShape(x, -.08, .45, p.t + x * 9); } },
    portrait() { box(-.34, -.46, .68, .88, .04, '#d9a441'); box(-.25, -.37, .5, .7, .02, '#4c0914', .03); c.save(); c.beginPath(); c.rect(-.24, -.36, .48, .68); c.clip(); poly([-.24, .34, -.14, .1, .14, .1, .24, .34], '#a3182c'); el(0, -.04, .13, .14, '#e6d3d8'); for (const s of [-1, 1]) poly([s * .06, -.13, s * .2, -.32, s * .15, -.05], '#f1e6cf'); eyes(0, -.03, .055, .025, '#d8202a'); c.restore(); },
    abyssorb(p) { poly([-.26, .4, .26, .4, .16, .16, -.16, .16], '#3d3444'); const g = Math.sin(p.t * 2) * .02; el(0, -.08, .29, .29, '#3a1f6b'); el(0, -.08, .18 + g, .18 + g, '#7a45c8', 0); el(.02, -.06, .08 - g, .08 - g, '#f0d8ff', 0); el(-.11, -.2, .06, .04, '#ffffff', 0, -.6); },
    den(p) { c.scale(1.15, 1.15); el(0, .1, .46, .34, '#6b5560'); el(0, .1, .34, .24, '#1a0d12'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .2; poly([Math.cos(a) * .4 - .05, .1 + Math.sin(a) * .28, Math.cos(a) * .46, -.12 + Math.sin(a) * .28, Math.cos(a) * .4 + .05, .1 + Math.sin(a) * .28], '#f1e6cf', .03); } if (p.own) { line(.0, .2, 0, -.4, '#8a5a34', .04); poly([.02, -.4, .32, -.32, .02, -.18], '#a3182c'); } else eyes(0, .1, .1, .045, '#ff9a3d'); },
    cache(p) { OBJ.chest({}); const g = Math.sin(p.t * 4) * .04; for (const [x, y] of [[-.3, -.36], [.32, -.28], [.05, -.46]]) poly([x, y - .1 - g, x + .035, y, x, y + .1 + g, x - .035, y], '#fff3b0', 0); },
    spike(p) { box(-.42, -.42, .84, .84, .06, '#4c3a3c', .035); const u = p.hot ? 1.35 : .8; for (const y of [-.2, .06, .32]) for (const x of [-.25, 0, .25]) { el(x, y, .08, .04, '#211317', 0); poly([x - .06, y, x, y - .22 * u, x + .06, y], p.hot ? '#ffb7a0' : '#c9ced1', .025); } },
    door() { box(-.46, -.46, .92, .92, .05, '#55413a'); box(-.38, -.4, .76, .84, .04, '#7b838a'); for (const x of [-.13, .13]) line(x, -.38, x, .42, '#4e555b', .02); for (const y of [-.22, .22]) { box(-.4, y - .06, .8, .12, .02, '#5d656c', .03); for (const x of [-.28, 0, .28]) el(x, y, .03, .03, '#c9ced1', .015); } el(.2, 0, .06, .06, '#d9a441', .03); },
    swamp(p) { c.beginPath(); c.moveTo(-.4, -.1); c.bezierCurveTo(-.42, -.46, .1, -.42, .25, -.36); c.bezierCurveTo(.5, -.25, .46, .2, .34, .34); c.bezierCurveTo(.1, .5, -.4, .44, -.42, .2); c.closePath(); fs('#6b8f2d'); el(-.08, -.15, .16, .06, '#9cc04a', 0); for (let i = 0; i < 3; i++) { const q = (p.t * .5 + i * .37) % 1; el([-.18, .16, .02][i], [.14, -.02, .28][i], .03 + q * .06, .03 + q * .06, '#b7d862', .02); } },
    chain(p) { const g = p.hot ? '#ffd9a0' : '#d8643f'; c.lineWidth = .045; c.strokeStyle = g; for (const r of [.4, .29]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } at(0, 0, p.t * .4, () => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 2 * TAU / 5 - TAU / 4; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * .29, Math.sin(a) * .29); } c.stroke(); }); },
    flame(p) { box(-.42, -.42, .84, .84, .06, '#4c3a3c', .035); el(0, .02, .3, .28, '#8f979c'); el(0, .02, .21, .19, '#211317'); if (p.off) return; flameShape(0, .12, p.hot ? 1.9 : .9, p.t); },
    nest() { el(0, .12, .43, .3, '#8a5a34'); el(0, .08, .31, .2, '#3a2219'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; line(Math.cos(a) * .34, .12 + Math.sin(a) * .23, Math.cos(a + .5) * .42, .12 + Math.sin(a + .5) * .29, '#c2935a', .03); } el(-.11, .03, .1, .14, '#e9dfc9', .035, -.2); el(.11, .04, .1, .14, '#b9d39a', .035, .2); el(.01, .1, .1, .13, '#e6a98c', .035); },
    chest(p) { const [A, B] = [['#9a5a2c', '#b56c34'], ['#8c2f3a', '#b33a48'], ['#c98a1e', '#f0b93a']][(p.lv || 1) - 1]; box(-.36, -.02, .72, .4, .04, A); if (p.empty) { box(-.36, -.34, .72, .22, .08, '#7b4522'); box(-.3, -.1, .6, .12, .02, '#211317', .03); } else { c.beginPath(); c.moveTo(-.36, 0); c.quadraticCurveTo(-.36, -.32, 0, -.32); c.quadraticCurveTo(.36, -.32, .36, 0); c.closePath(); fs(B); el(0, -.02, .22, .04, '#ffe36b', 0); } for (const x of [-.25, .25]) line(x, -.2, x, .36, '#e8b52f', .05); box(-.08, -.05, .16, .17, .03, '#e8b52f'); el(0, .03, .025, .035, INK, 0); },
    altar(p) { poly([-.34, .4, .34, .4, .24, .18, -.24, .18], '#6b5560'); const y = Math.sin(p.t * 2) * .03; poly([0, -.42 + y, .17, -.12 + y, 0, .16 + y, -.17, -.12 + y], '#3f9fc0'); poly([0, -.42 + y, .05, -.12 + y, 0, .16 + y, -.17, -.12 + y], '#9fe2ee', .02); },
    spring(p) { el(0, .12, .42, .3, '#9a8f8a'); el(0, .09, .33, .21, '#2f8f8a'); const q = (p.t * .7) % 1; c.globalAlpha *= 1 - q; el(0, .09, .3 * q, .19 * q, null, .02); c.globalAlpha = 1; box(-.05, -.24, .1, .32, .03, '#b9aea6'); el(0, -.26, .13, .06, '#9ff0d8'); },
    banner(p) { line(-.24, .4, -.24, -.44, '#8a5a34', .05); const w = Math.sin(p.t * 3) * .04; c.beginPath(); c.moveTo(-.22, -.4); c.quadraticCurveTo(.05, -.46 + w, .36, -.36 + w); c.lineTo(.22, -.14 + w); c.lineTo(.36, .1 + w); c.quadraticCurveTo(.05, .0 + w, -.22, .08); c.closePath(); fs('#a3182c'); el(.0, -.18, .08, .075, '#f1e6cf', .025); eyes(0, -.18, .032, .018); poly([-.07, -.22, -.13, -.32, -.03, -.25], '#f1e6cf', .02); poly([.07, -.22, .13, -.32, .03, -.25], '#f1e6cf', .02); },
  };
  // 絵のある設備。動く部分(炎・水晶・旗)だけを重ねて描く
  const pulse = (x, y, r, col, a) => { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
  const PAINT = {
    spike(p) { prop(p.hot ? 'spikehot' : 'spike'); },
    chest(p) { prop('chest' + (p.lv || 1) + (p.empty ? 'e' : '')); },
    swamp(p) { prop('swamp'); for (let i = 0; i < 3; i++) { const q = (p.t * .5 + i * .37) % 1, a = c.globalAlpha; c.globalAlpha = a * (1 - q * q); el([-.18, .16, .02][i], [.14, -.02, .28][i], .02 + q * .06, .02 + q * .05, '#c4e67880', .012); c.globalAlpha = a; } },
    chain(p) { pulse(0, 0, .5, '#ff4a2a', p.hot ? .9 : .28 + Math.sin(p.t * 3) * .1); at(0, 0, p.t * .4, () => prop('chain')); if (p.hot) at(0, 0, -p.t, () => prop('chain', 0, 0, 1.12)); },
    ward(p) { prop('ward'); if (!p.off) for (const y of [-.32, -.1, .1]) pulse(0, y, .16, '#ff7a3a', .55 + Math.sin(p.t * 3 + y * 6) * .3); },
    flame(p) { prop('flame'); if (!p.off) fire(0, .16, p.hot ? 2 : .95, p.t); },
    altar(p) { prop('altar'); prop('altar2', 0, -.12 + Math.sin(p.t * 2) * .03); },
    spring(p) { prop('spring'); for (const o of [0, .5]) { const q = (p.t * .5 + o) % 1, a = c.globalAlpha; c.globalAlpha = a * (1 - q) * .8; c.strokeStyle = '#d8fff6'; c.lineWidth = .014; c.beginPath(); c.ellipse(0, .12, .3 * q, .18 * q, 0, 0, TAU); c.stroke(); c.globalAlpha = a; } },
    banner(p) { prop('pole'); c.save(); c.translate(0, -.5); c.transform(1, 0, Math.sin(p.t * 2.4) * .09, 1 + Math.sin(p.t * 3.1) * .02, 0, 0); prop('cloth', 0, .5); c.restore(); },
    candle(p) { prop('candle'); fire(0, -.22, .5, p.t); fire(-.24, .12, .3, p.t + 3); fire(.24, .12, .3, p.t + 5); },
    ritual(p) { prop('ritual'); pulse(0, -.1, .4, '#c83af0', .4 + Math.sin(p.t * 3) * .15); prop('ritual2', 0, -.24 + Math.sin(p.t * 2) * .03); for (const x of [-.34, .34]) fire(x, -.08, .36, p.t + x * 9); },
    abyssorb(p) { prop('abyssorb'); pulse(0, -.12, .42, '#a04aff', .35 + Math.sin(p.t * 2) * .2); },
    den(p) { prop('den', 0, 0, 1.12); if (p.own) prop('denflag', 0, -.1); else for (const s of [-1, 1]) { pulse(s * .09, .1, .1, '#ff8a2a', .9); el(s * .09, .1, .026, .02, '#ffd98a', 0); } },
    cache(p) { prop('chest3'); for (const [x, y] of [[-.3, -.36], [.32, -.28], [.05, -.46]]) pulse(x, y, .14 + Math.sin(p.t * 4 + x * 9) * .05, '#fff0a8', .9); },
  };
  function obj(ctx, k, x, y, s, p = {}) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); if (p.off) c.globalAlpha = .45; const q = { t: 0, ...p }; if (!PROP.spike) OBJ[k](q); else if (PAINT[k]) PAINT[k](q); else prop(k); c.restore(); if (p.lv > 1) { c.save(); c.translate(x, y); c.scale(s, s); for (let i = 1; i < p.lv; i++) { const cx = .34 - (i - 1) * .2; poly([cx, -.46, cx + .1, -.36, cx, -.26, cx - .1, -.36], '#ffd24a', .03); } c.restore(); } }

  function throne(ctx, x, y, s, t, hp, line_ = 1) {
    c = ctx; ow = line_; c.save(); c.translate(x, y); c.scale(s, s);
    if (PROP.throne) { const g = 1 + Math.sin(t * (hp < .4 ? 9 : 3)) * .08; prop('throne'); pulse(0, -.12, .5 * g, '#ff4a2a', .3 + (1 - hp) * .3); prop('core', 0, -.12, g); if (hp < .6) line(-.02, -.28, .06, -.12, INK, .005); if (hp < .3) line(.06, -.12, -.04, .04, INK, .005); c.restore(); ow = 1; return; }
    el(0, .42, .62, .14, '#0006', 0);
    poly([-.42, .42, -.48, -.5, -.3, -.36, -.2, -.86, 0, -.62, .2, -.86, .3, -.36, .48, -.5, .42, .42], '#4a2a35');
    poly([-.28, .22, -.28, -.3, 0, -.46, .28, -.3, .28, .22], '#a3182c'); box(-.36, .14, .72, .24, .05, '#6b3b48');
    const g = 1 + Math.sin(t * (hp < .4 ? 9 : 3)) * .08; at(0, -.12, 0, () => { c.scale(g, g); poly([0, -.24, .15, -.02, 0, .22, -.15, -.02], '#ff5a3c'); poly([0, -.24, .04, -.02, 0, .22, -.15, -.02], '#ffc2a0', .015); });
    if (hp < .6) line(-.02, -.28, .06, -.12, INK, .005); if (hp < .3) line(.06, -.12, -.04, .04, INK, .005);
    c.restore(); ow = 1;
  }
  function torch(ctx, x, y, s, t) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); if (PROP.sconce) { prop('sconce', 0, .08); fire(0, .1, 1, t); } else { line(0, .2, 0, .02, '#6b3b22', .06); flameShape(0, .04, .85, t); } c.restore(); }

  // ---------- 地形(変更時だけ描き直す) ----------
  const hash = (x, y, n = 0) => { let h = x * 374761393 + y * 668265263 + n * 1442695041 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const RK = t => t === 0 || t === 2 || t === 3 || t === 4 || t === 5 || t === 8;
  const isTorch = (S, x, y) => { const { at: A } = Sim, i = A(x, y); return y > 3 && S.seen[i] && S.tiles[i] === 1 && RK(S.tiles[A(x, y - 1)]) && (x * 3 + y * 5) % 7 === 0; };
  // (X0,Y0) から n×n マスを描く。未踏の地は霧。質感は SCENE の画像(8マスごとに繰り返す)
  function terrain(ctx, S, s, X0, Y0, n0) {
    c = ctx; ow = 1; const { W, H, at: A } = Sim, tiles = S.tiles, sn = (x, y) => Sim.inb(x, y) && S.seen[A(x, y)], fl = (x, y) => Sim.inb(x, y) && !RK(tiles[A(x, y)]);
    const X1 = Math.min(W, X0 + n0), Y1 = Math.min(H, Y0 + n0), FLAT = { floor: '#5c565c', rock: '#2f2c37', face: '#5a5460', wall: '#6d6874', water: '#1f5a66', lava: '#a5371c' };
    const tile = (k, x, y, m, h = 1, dy = 0) => { const t = TEX[k]; if (t) c.drawImage(t, (x % m) * 64, h < 1 ? 0 : (y % m) * 64, 64, h < 1 ? t.naturalHeight : 64, x, y + dy, 1.01, h + .01); else { c.fillStyle = FLAT[k]; c.fillRect(x, y + dy, 1.02, h + .02); } };
    const fade = (x, y, w, h, x1, y1, a) => { const g = c.createLinearGradient(x1 < 0 ? x + w : x, y1 < 0 ? y + h : y, x1 > 0 ? x + w : x, y1 > 0 ? y + h : y); g.addColorStop(0, `rgba(8,5,12,${a})`); g.addColorStop(1, 'rgba(8,5,12,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = FOG; c.fillRect(0, 0, n0 * s, n0 * s); c.imageSmoothingQuality = 'high';
    c.save(); c.scale(s, s); c.translate(-X0, -Y0);
    const each = f => { for (let y = Math.max(0, Y0 - 1); y < Math.min(H, Y1 + 1); y++) for (let x = Math.max(0, X0 - 1); x < Math.min(W, X1 + 1); x++) if (sn(x, y)) f(x, y, tiles[A(x, y)]); };
    each((x, y, t) => {
      if (t === 6 || t === 7) { tile(t === 6 ? 'water' : 'lava', x, y, 4); return; }
      if (t === 1) { tile('floor', x, y, 8); return; }
      if (t === 8) tile('wall', x, y, 4); else tile('rock', x, y, 8);
      if (t === 2 && x && y > 2 && x < W - 1 && y < H - 1) prop('bed', x + .5, y + (fl(x, y + 1) ? .22 : .5), hash(x, y) > .5 ? -1 : 1);
      if (fl(x, y + 1)) { tile('face', x, y, 8, .62, .4); fade(x, y + .4, 1.01, .16, 0, 1, .45); }
      if (t > 2 && t < 6) prop(['gold', 'mana', 'gem'][t - 3] + (hash(x, y) > .5 ? 1 : 0), x + .5, y + .5, hash(x, y, 2) > .5 ? -1 : 1);
    });
    // 岩ぎわの影と、欠けた縁
    const rim = (x, y, a, q) => { if (!TEX.edge) return; c.save(); c.translate(x, y); c.rotate(a); c.drawImage(TEX.edge, (q % 8) * 64, 0, 64, 28, -.5, 0, 1.01, .32); c.restore(); };
    each((x, y, t) => {
      if (!fl(x, y)) return; const d = t === 1 ? .62 : .5, L = !fl(x - 1, y), R = !fl(x + 1, y), U = !fl(x, y - 1), B = !fl(x, y + 1);
      if (U) fade(x, y, 1.01, .5, 0, 1, d + .15); if (L) fade(x, y, .42, 1.01, 1, 0, d); if (R) fade(x + .58, y, .43, 1.01, -1, 0, d - .1); if (B) fade(x, y + .66, 1.01, .35, 0, -1, d - .15);
    });
    each((x, y) => { if (!fl(x, y)) return; if (!fl(x - 1, y)) rim(x - .12, y + .5, -Math.PI / 2, y); if (!fl(x + 1, y)) rim(x + 1.12, y + .5, Math.PI / 2, y + 3); if (!fl(x, y + 1)) rim(x + .5, y + 1.12, Math.PI, x + 5); if (!fl(x, y - 1)) rim(x + .5, y - .68, 0, x); });
    each((x, y, t) => { // 水辺と溶岩のふち
      if (t !== 6 && t !== 7) return; const q = (a, b) => Sim.inb(x + a, y + b) && tiles[A(x + a, y + b)] === 1;
      if (q(0, -1)) { fade(x, y, 1.01, .4, 0, 1, .6); rim(x + .5, y - .12, 0, x); } if (q(0, 1)) rim(x + .5, y + 1.12, Math.PI, x + 5); if (q(-1, 0)) rim(x - .12, y + .5, -Math.PI / 2, y); if (q(1, 0)) rim(x + 1.12, y + .5, Math.PI / 2, y + 3);
    });
    // 玉座の絨毯と入口の階段
    const [tx, ty] = DATA.THRONE;
    if (TEX.carpet) c.drawImage(TEX.carpet, tx + .1, ty - 1.5, .8, 2.2); else { c.fillStyle = '#8c1a2b'; c.fillRect(tx + .15, ty - 1.4, .7, 2); }
    for (const e of S.ents) if (e.known) for (let i = 0; i < 6; i++) { const y = i * .33, l = 1 - i * .13; if (TEX.wall) c.drawImage(TEX.wall, 0, i * 32, 184, 21, e.x - .94, y, 2.88, .33); c.fillStyle = `rgba(255,236,196,${.5 * l})`; c.fillRect(e.x - .94, y, 2.88, .2); fade(e.x - .94, y + .2, 2.88, .13, 0, -1, .75); }
    // 灯り
    c.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let y = Math.max(1, Y0 - 3); y < Math.min(H, Y1 + 3); y++) for (let x = Math.max(1, X0 - 3); x < Math.min(W - 1, X1 + 3); x++) {
      const t = tiles[A(x, y)]; if (isTorch(S, x, y)) glow(x + .5, y - .1, 2.6, 'rgba(255,130,50,.34)');
      if (sn(x, y)) { if (t === 4) glow(x + .5, y + .5, 1, 'rgba(70,170,200,.22)'); if (t === 5) glow(x + .5, y + .5, 1, 'rgba(230,60,110,.2)'); if (t === 7 && (x + y) % 2) glow(x + .5, y + .5, 2, 'rgba(255,90,30,.12)'); }
    }
    glow(tx + .5, ty + .3, 3.4, 'rgba(255,60,40,.3)'); for (const e of S.ents) if (e.known) glow(e.x + .5, 1, 4.5, 'rgba(255,225,160,.3)');
    // 霧。マスごとの濃さを小さな画像に描き、引き伸ばして縁をぼかす
    c.globalCompositeOperation = 'source-over'; const F = fogCv.getContext('2d'), n = n0 + 2; fogCv.width = fogCv.height = n; F.fillStyle = FOG;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!sn(X0 - 1 + x, Y0 - 1 + y)) F.fillRect(x, y, 1, 1);
    c.imageSmoothingEnabled = true; for (let i = 0; i < 3; i++) c.drawImage(fogCv, X0 - 1, Y0 - 1, n, n); c.restore();
  }
  // 入口の門。閉じると落とし格子が下りる
  function gate(ctx, x, y, e, frac) {
    c = ctx; c.save(); c.translate(x, y);
    if (PROP.bars) {
      if (e.closed) { c.globalAlpha = frac < .35 ? .6 : 1; for (let i = -1; i <= 1; i++) if (!i || e.w === 3 || (e.w === 2 && i > 0)) prop('bars', i, 0); c.globalAlpha = 1; }
      for (const s of [-1, 1]) prop('pillar', s * 1.58, 0, s); prop('lintel', 0, -.86);
    } else {
      if (e.closed) for (let i = -7; i <= 7; i++) if (Math.abs(i) < 3 || e.w === 3 || (e.w === 2 && i > 0)) line(i * .2, -.5, i * .2, .42, '#7b838a', .05);
      for (const s of [-1.55, 1.55]) box(s - .17, -.75, .34, 1.25, .05, '#625d6a'); box(-1.75, -1, 3.5, .34, .06, '#7d7884');
    }
    c.restore();
  }
  const isUnit = k => k === 'king' || k === 'imp' || !!HERO[k] || !!KIN[k];
  function icon(cv, k, px) {
    const r = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = px * r; cv.style.width = cv.style.height = px + 'px';
    const x = cv.getContext('2d'), s = px * r;
    if (PIC[k]) { const m = PIC[k].m, z = s * .94 / Math.max(m.naturalWidth, m.naturalHeight), w = m.naturalWidth * z, h = m.naturalHeight * z; x.imageSmoothingQuality = 'high'; x.drawImage(shrink(k, h), (s - w) / 2, (s - h) / 2, w, h); return; }
    const V = KIN[k], tall = V && (V[2].crown || V[2].hat || V[2].helm || V[2].feather || V[2].flame), big = V ? ({ dragon: V[2].slim ? .48 : .57, minotaur: .6, orc: .74, vampire: .82, wolf: .84 }[V[0]] || .9) * (tall ? .84 : 1) * (.94 + .06 * Math.min(1.2, V[1])) / V[1] : k === 'king' ? .72 : HERO[k]?.s ? .68 : .9;
    if (isUnit(k)) unit(x, k, s / 2, s * (V ? .95 - .42 * big : .54 + (1 - big) * .16), s * big, { t: 1, noShadow: true }); else if (k === 'throne') throne(x, s / 2, s * .64, s * .66, 0, 1);
    else if (OBJ[k]) obj(x, k, s / 2, s / 2, s * .92, { t: 1 }); else if (PROP['i_' + k]) { const q = PROP['i_' + k], z = s * .96 / Math.max(q.w, q.h); x.imageSmoothingQuality = 'high'; x.drawImage(shrink('i_' + k, z * q.h, PROP), (s - z * q.w) / 2, (s - z * q.h) / 2, z * q.w, z * q.h); } else glyph(x, k, s);
  }
  // 道具・魔法のアイコン(絵の読み込みが済むまでの予備)
  function glyph(ctx, k, s) {
    c = ctx; c.save(); c.translate(s / 2, s / 2); c.scale(s, s);
    if (GF[k]) { c.scale(.92, .92); GF[k](); }
    if (k === 'dig') at(-.02, .1, .7, () => { c.scale(1.3, 1.3); weapon.pick(); });
    if (k === 'fill') { for (const [x, y] of [[-.36, .08], [.02, .08], [-.17, -.22]]) box(x, y, .35, .27, .05, '#a86a58'); }
    if (k === 'look') { el(-.06, -.06, .24, .24, '#cfe9ee', .07); line(.13, .13, .33, .33, '#8a5a34', .09); }
    if (k === 'slash') for (const d of [-.2, 0, .2]) { line(.2 + d, -.34, -.12 + d, .32, INK, .17); line(.2 + d, -.34, -.12 + d, .32, '#f1e6cf', .09); }
    if (k === 'sell') { el(.08, .08, .28, .28, '#d99a2c'); el(-.06, -.06, .28, .28, '#ffd24a'); line(-.06, -.18, -.06, .06, '#a8691c', .04); }
    if (k === 'fire') { flameShape(0, .32, 2, 0); }
    if (k === 'fear') { el(0, 0, .34, .24, '#f1e6cf'); el(0, 0, .15, .2, '#d8202a'); el(0, 0, .05, .16, INK, 0); for (const a of [-2.2, -1.57, -.94]) line(Math.cos(a) * .34, Math.sin(a) * .3, Math.cos(a) * .44, Math.sin(a) * .42, '#d8202a', .03); }
    if (k === 'summon') { c.scale(1.5, 1.5); el(0, -.06, .2, .18, '#f1e6cf'); box(-.1, .07, .2, .1, .03, '#f1e6cf'); eyes(0, -.04, .085, .05); eyes(0, -.04, .085, .02, '#ff5a3c'); }
    if (k === 'eye') { c.beginPath(); c.moveTo(-.42, 0); c.quadraticCurveTo(0, -.42, .42, 0); c.quadraticCurveTo(0, .42, -.42, 0); fs('#f1e6cf'); el(0, 0, .17, .17, '#2f8f98'); el(0, 0, .07, .07, INK, 0); el(-.05, -.06, .03, .03, '#fff', 0); }
    if (k === 'heal') { c.beginPath(); c.moveTo(0, .34); c.bezierCurveTo(-.55, -.02, -.28, -.42, 0, -.16); c.bezierCurveTo(.28, -.42, .55, -.02, 0, .34); fs('#b52a4a'); line(0, -.08, 0, .16, '#fff', .05); line(-.12, .04, .12, .04, '#fff', .05); }
    c.restore();
  }
  return { load, pics: PIC, props: PROP, tex: TEX, unit, obj, throne, torch, terrain, isTorch, gate, icon, isUnit, flame(ctx, x, y, s, t) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); fire(0, 0, 1, t); c.restore(); } };
})();
