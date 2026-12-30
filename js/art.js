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
    slime(p) {
      const q = Math.sin(p.t * 4) * .03;
      c.beginPath(); c.moveTo(-.3 - q, .38); c.bezierCurveTo(-.4, .05, -.18, -.18 + q, 0, -.2 + q); c.bezierCurveTo(.18, -.18 + q, .4, .05, .3 + q, .38); c.quadraticCurveTo(0, .44, -.3 - q, .38); fs('#5fae5a');
      el(-.13, .0, .06, .035, '#c5edab', 0, -.6); eyes(.04, .13, .1, .04); c.beginPath(); c.arc(.04, .2, .06, .2, 2.9); fs(null, .03);
    },
    goblin(p) {
      el(-.09, .37, .07, .05, '#4d6b2c'); el(.09, .37, .07, .05, '#4d6b2c');
      poly([-.13, .05, .13, .05, .17, .34, -.17, .34], '#8a5a34');
      for (const s of [-1, 1]) poly([s * .14, -.12, s * .43, -.22, s * .17, .0], '#7fa03e');
      el(0, -.08, .21, .18, '#7fa03e'); el(-.06, -.09, .05, .055, '#ffe36b', .025); el(.1, -.09, .05, .055, '#ffe36b', .025); eyes(.03, -.085, .08, .018);
      poly([-.04, .04, .0, -.02, .02, .04], '#fff', .015); poly([.07, .04, .1, -.02, .13, .04], '#fff', .015);
      at(.24, .14, .2 + p.swing, weapon.club);
    },
    skeleton(p) {
      const B = '#f1e6cf';
      line(-.07, .22, -.09, .36, B, .05); line(.07, .22, .09, .36, B, .05); line(0, 0, 0, .22, B, .05);
      for (const y of [.06, .13]) line(-.12, y, .12, y, B, .035);
      line(-.1, .22, .1, .22, B, .05); line(-.13, .05, -.22, .18, B, .04);
      el(0, -.16, .2, .18, B); box(-.1, -.03, .2, .09, .03, B); eyes(.02, -.15, .085, .05); eyes(.02, -.15, .085, .02, '#e0442f');
      for (const x of [-.04, .02]) line(x, .0, x, .04, INK, .002);
      at(.24, .14, .2 + p.swing, () => weapon.sword(.33, '#b9b2a2'));
    },
    bat(p) {
      const f = Math.sin(p.t * 16) * .14; c.translate(0, -.12 + Math.sin(p.t * 5) * .04);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .1, 0); c.quadraticCurveTo(s * .25, -.3 + f, s * .47, -.16 + f); c.quadraticCurveTo(s * .4, 0, s * .38, .12 + f); c.quadraticCurveTo(s * .3, .03, s * .24, .16); c.quadraticCurveTo(s * .18, .08, s * .1, .14); c.closePath(); fs('#7a2f3f'); }
      for (const s of [-1, 1]) poly([s * .04, -.12, s * .15, -.3, s * .17, -.06], '#5a2734');
      el(0, .02, .17, .17, '#5a2734'); eyes(.02, 0, .065, .035, '#ffd24a'); poly([-.03, .08, 0, .16, .02, .08], '#fff', .015); poly([.05, .08, .07, .16, .1, .08], '#fff', .015);
    },
    orc(p) {
      el(-.13, .37, .09, .06, '#4a3a2a'); el(.13, .37, .09, .06, '#4a3a2a');
      poly([-.24, -.02, .24, -.02, .24, .33, -.24, .33], '#5f7f54'); poly([-.24, .16, .24, .16, .26, .34, -.26, .34], '#7b4a2a'); poly([-.24, -.02, -.1, -.02, .24, .2, .16, .22], '#8f979c');
      el(0, -.16, .22, .19, '#6f9461'); line(-.13, -.23, -.02, -.19, INK, .01); line(.19, -.23, .08, -.19, INK, .01); eyes(.03, -.15, .08, .028, '#e0442f');
      box(-.1, -.06, .25, .07, .03, '#5f7f54', .03); poly([-.09, -.03, -.06, -.14, -.03, -.03], '#f1e6cf', .025); poly([.08, -.03, .11, -.14, .14, -.03], '#f1e6cf', .025);
      at(.3, .12, .25 + p.swing, weapon.axe);
    },
    warlock(p) {
      const y = Math.sin(p.t * 2.5) * .025; c.translate(0, y);
      c.beginPath(); c.moveTo(-.12, -.05); c.quadraticCurveTo(-.2, .2, -.28, .38); c.lineTo(-.12, .32); c.lineTo(0, .4); c.lineTo(.12, .32); c.lineTo(.28, .38); c.quadraticCurveTo(.2, .2, .12, -.05); c.closePath(); fs('#5b2b52');
      c.beginPath(); c.moveTo(-.23, .02); c.quadraticCurveTo(-.27, -.3, .03, -.42); c.quadraticCurveTo(.27, -.28, .23, .02); c.quadraticCurveTo(0, .12, -.23, .02); fs('#743a68');
      el(.02, -.11, .15, .14, '#1a0d12', 0); eyes(.03, -.11, .06, .032, '#ff9a3d');
      at(.27, .12, .1 + p.swing * .5, () => weapon.staff('#ff7a3d'));
    },
    minotaur(p) {
      c.translate(0, -.08); c.scale(1.2, 1.2);
      el(-.12, .37, .08, .05, '#2e1a14'); el(.12, .37, .08, .05, '#2e1a14');
      poly([-.27, -.05, .27, -.05, .19, .34, -.19, .34], '#8a4a30'); poly([-.19, .2, .19, .2, .21, .35, -.21, .35], '#4a2c20'); el(0, .22, .05, .05, '#d9a441', .03);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .13, -.24); c.quadraticCurveTo(s * .42, -.2, s * .38, -.47); c.quadraticCurveTo(s * .27, -.32, s * .1, -.34); c.closePath(); fs('#f1e6cf'); }
      el(0, -.17, .19, .18, '#7a3d28'); eyes(.02, -.2, .08, .028, '#ffd24a'); el(.02, -.07, .13, .08, '#c58a6a'); eyes(.02, -.07, .05, .017); c.beginPath(); c.arc(.02, -.02, .045, 0, Math.PI); c.lineWidth = .025; c.strokeStyle = '#d9a441'; c.stroke();
      at(.31, .1, .25 + p.swing, () => { c.scale(1.25, 1.25); weapon.axe(); });
    },
    dragon(p) {
      const f = Math.sin(p.t * 3) * .06; c.translate(0, -.22); c.scale(1.6, 1.6);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .1, .02); c.quadraticCurveTo(s * .25, -.32 + f, s * .5, -.3 + f); c.lineTo(s * .44, -.02 + f); c.lineTo(s * .34, -.05); c.lineTo(s * .3, .12); c.lineTo(s * .2, .05); c.closePath(); fs('#d97a2c'); }
      c.beginPath(); c.moveTo(-.12, .28); c.quadraticCurveTo(-.42, .38, -.45, .14); c.quadraticCurveTo(-.32, .26, -.12, .16); fs('#b32f24');
      el(0, .18, .2, .2, '#b32f24'); el(0, .21, .12, .15, '#f0c27a', .02);
      el(-.13, .36, .08, .045, '#8c2420'); el(.13, .36, .08, .045, '#8c2420');
      for (const s of [-1, 1]) poly([s * .06, -.2, s * .2, -.4, s * .15, -.13], '#f1e6cf');
      el(0, -.1, .17, .15, '#c43a2b'); el(.03, -.03, .13, .085, '#c43a2b'); eyes(.03, -.13, .08, .032, '#ffe36b'); eyes(.03, -.125, .08, .013); eyes(.04, -.04, .035, .012);
      poly([-.03, .03, -.01, .08, .01, .035], '#fff', .012); poly([.08, .03, .1, .08, .12, .03], '#fff', .012);
    },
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
  function unit(ctx, k, x, y, s, p = {}) {
    c = ctx; ow = p.ow || 1; const t = p.t || 0, moving = p.moving, step = moving ? Math.sin(t * 12) * .05 : 0;
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!p.noShadow) { c.globalAlpha *= .35; el(0, .4, k === 'king' || HERO[k]?.s ? .34 : k === 'dragon' ? .5 : .24, .08, '#000', 0); c.globalAlpha = p.alpha ?? 1; }
    c.scale(p.face < 0 ? -1 : 1, 1); if (p.lead) c.scale(1.3, 1.3); c.translate((p.atk || 0) * .12, moving ? -Math.abs(Math.sin(t * 12)) * .05 : 0);
    if (moving) c.rotate(Math.sin(t * 12) * .05);
    const q = { t, step, swing: (p.atk || 0) * 1.3, rage: p.rage };
    if (k === 'king') king(q); else (HERO[k] ? hero(k, q) : MON[k](q));
    c.restore(); ow = 1;
  }

  // ---------- 設置物 ----------
  const flameShape = (x, y, s, t) => { const w = Math.sin(t * 9 + x * 5) * .03; for (const [q, col] of [[1, '#e0442f'], [.68, '#ff9a3d'], [.38, '#ffe9a0']]) { c.beginPath(); c.moveTo(x - .12 * s * q, y); c.quadraticCurveTo(x - .17 * s * q, y - .16 * s * q, x + w, y - .38 * s * q); c.quadraticCurveTo(x + .17 * s * q, y - .16 * s * q, x + .12 * s * q, y); c.quadraticCurveTo(x, y + .06 * s, x - .12 * s * q, y); fs(col, 0); } };
  const OBJ = {
    prison() { box(-.42, -.4, .84, .84, .05, '#3a2c30'); el(0, .05, .13, .13, '#f3c9a0'); poly([-.14, .16, .14, .16, .18, .4, -.18, .4], '#8f979c'); for (const x of [-.32, -.16, 0, .16, .32]) line(x, -.36, x, .4, '#aab3b8', .035); line(-.4, -.36, .4, -.36, '#7b838a', .06); line(-.4, .4, .4, .4, '#7b838a', .06); },
    grave() { el(0, .34, .38, .1, '#4a3a2a'); c.beginPath(); c.moveTo(-.24, .34); c.lineTo(-.24, -.1); c.arc(0, -.12, .24, Math.PI, TAU); c.lineTo(.24, .34); c.closePath(); fs('#8f979c'); line(0, -.24, 0, .08, '#5d656c', .05); line(-.1, -.13, .1, -.13, '#5d656c', .05); el(-.3, .3, .07, .05, '#5fae5a', .025); },
    ward(p) { poly([-.2, .4, .2, .4, .13, -.3, 0, -.44, -.13, -.3], '#5b5360'); const g = .06 + Math.sin(p.t * 3) * .015; for (const y of [-.2, .02, .24]) el(0, y, g, g, p.off ? '#4e4650' : '#ff7a4a', .025); },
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
  function obj(ctx, k, x, y, s, p = {}) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); if (p.off) c.globalAlpha = .45; OBJ[k]({ t: 0, ...p }); c.restore(); if (p.lv > 1) { c.save(); c.translate(x, y); c.scale(s, s); for (let i = 1; i < p.lv; i++) { const cx = .34 - (i - 1) * .2; poly([cx, -.46, cx + .1, -.36, cx, -.26, cx - .1, -.36], '#ffd24a', .03); } c.restore(); } }

  function throne(ctx, x, y, s, t, hp, line_ = 1) {
    c = ctx; ow = line_; c.save(); c.translate(x, y); c.scale(s, s);
    el(0, .42, .62, .14, '#0006', 0);
    poly([-.42, .42, -.48, -.5, -.3, -.36, -.2, -.86, 0, -.62, .2, -.86, .3, -.36, .48, -.5, .42, .42], '#4a2a35');
    poly([-.28, .22, -.28, -.3, 0, -.46, .28, -.3, .28, .22], '#a3182c'); box(-.36, .14, .72, .24, .05, '#6b3b48');
    const g = 1 + Math.sin(t * (hp < .4 ? 9 : 3)) * .08; at(0, -.12, 0, () => { c.scale(g, g); poly([0, -.24, .15, -.02, 0, .22, -.15, -.02], '#ff5a3c'); poly([0, -.24, .04, -.02, 0, .22, -.15, -.02], '#ffc2a0', .015); });
    if (hp < .6) line(-.02, -.28, .06, -.12, INK, .005); if (hp < .3) line(.06, -.12, -.04, .04, INK, .005);
    c.restore(); ow = 1;
  }
  function torch(ctx, x, y, s, t) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); line(0, .2, 0, .02, '#6b3b22', .06); flameShape(0, .04, .85, t); c.restore(); }

  // ---------- 地形(変更時だけ描き直す) ----------
  const hash = (x, y, n = 0) => { let h = x * 374761393 + y * 668265263 + n * 1442695041 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const RK = t => t === 0 || t === 2 || t === 3 || t === 4 || t === 5 || t === 8;
  const isTorch = (S, x, y) => { const { at: A } = Sim, i = A(x, y); return y > 3 && S.seen[i] && S.tiles[i] === 1 && RK(S.tiles[A(x, y - 1)]) && (x * 3 + y * 5) % 7 === 0; };
  // (X0,Y0) から n×n マスを描く。未踏の地は霧。
  function terrain(ctx, S, s, X0, Y0, n0) {
    c = ctx; ow = 1; const { W, H, at: A } = Sim, tiles = S.tiles, sn = (x, y) => Sim.inb(x, y) && S.seen[A(x, y)], fl = (x, y) => Sim.inb(x, y) && !RK(tiles[A(x, y)]);
    const X1 = Math.min(W, X0 + n0), Y1 = Math.min(H, Y0 + n0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#170c11'; c.fillRect(0, 0, n0 * s, n0 * s);
    c.save(); c.scale(s, s); c.translate(-X0, -Y0);
    for (let y = Math.max(0, Y0 - 1); y < Y1; y++) for (let x = Math.max(0, X0 - 1); x < X1; x++) {
      const t = tiles[A(x, y)], v = hash(x, y); if (!sn(x, y)) continue;
      if (t === 6 || t === 7) { const w = t === 6; c.fillStyle = w ? '#1f5a66' : '#b5371c'; c.fillRect(x, y, 1.02, 1.02); for (let i = 0; i < 2; i++) el(x + .25 + hash(x, y, i) * .5, y + .25 + i * .45, .2, .05, w ? '#3f8f98' : '#ffa23d', 0); if (RK(tiles[A(x, y - 1)])) { c.fillStyle = '#12080c88'; c.fillRect(x, y, 1, .22); } continue; }
      if (t === 1) {
        c.fillStyle = '#6a5250'; c.fillRect(x, y, 1.02, 1.02);
        // 石畳
        const off = y % 2 ? .5 : 0;
        for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) { const n = hash(x * 2 + q, y * 2 + r, 3); c.fillStyle = `hsl(${6 + n * 14} ${13 + n * 6}% ${37 + n * 9}%)`; const px = x + q * .5 + .02, py = y + r * .5 + .02; box(px, py, .46, .46, .06, c.fillStyle, 0); }
        if (v > .86) { c.strokeStyle = '#4c383a'; c.lineWidth = .03; c.beginPath(); c.moveTo(x + .2, y + .3 + off * .2); c.lineTo(x + .45, y + .5); c.lineTo(x + .4, y + .75); c.stroke(); }
        if (!fl(x, y - 1)) { const g = c.createLinearGradient(0, y, 0, y + .4); g.addColorStop(0, '#12080ccc'); g.addColorStop(1, '#12080c00'); c.fillStyle = g; c.fillRect(x, y, 1, .4); }
        if (!fl(x - 1, y)) { c.fillStyle = '#12080c55'; c.fillRect(x, y, .12, 1); }
      } else {
        const bed = t === 2; c.fillStyle = bed ? '#24161b' : v > .5 ? '#3a2126' : '#3e2429'; c.fillRect(x, y, 1.02, 1.02);
        for (let i = 0; i < 3; i++) { const a = hash(x, y, i + 5), b = hash(x, y, i + 9); el(x + .15 + a * .7, y + .15 + b * .7, .06 + a * .08, .04 + b * .05, bed ? '#1b1014' : a > .5 ? '#4b2d31' : '#311b20', 0); }
        if (t === 8) { c.fillStyle = '#6d5a5c'; c.fillRect(x, y, 1.02, 1.02); for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) box(x + q * .5 + .03, y + r * .33 + .03, .44, .27, .04, r % 2 ? '#8f7c7c' : '#7f6c6e', 0); continue; }
        if (bed && x && y > 2 && x < W - 1 && y < H - 1) { poly([x + .12, y + .75, x + .3, y + .2, x + .62, y + .14, x + .88, y + .5, x + .8, y + .86], '#514349', .04); poly([x + .3, y + .2, x + .62, y + .14, x + .55, y + .45], '#6b5b60', 0); }
        if (fl(x, y + 1)) { // 手前に見える壁面
          c.fillStyle = '#7d4a41'; c.fillRect(x, y + .42, 1.02, .6);
          for (let r = 0; r < 2; r++) for (let q = -1; q < 3; q++) { const px = x + q * .5 + (r ? .25 : 0) + .02, x0 = Math.max(x, px), x1 = Math.min(x + 1, px + .46); if (x1 > x0) { const n = hash(x * 3 + q, y, r); c.fillStyle = `hsl(${8 + n * 8} 32% ${36 + n * 9}%)`; c.fillRect(x0, y + .45 + r * .28, x1 - x0, .25); } }
          c.fillStyle = '#a86a58'; c.fillRect(x, y + .38, 1.02, .07);
        }
        if (t === 3) for (let i = 0; i < 5; i++) { const px = x + .2 + hash(x, y, i + 20) * .6, py = y + .18 + hash(x, y, i + 30) * .5; poly([px, py - .09, px + .1, py, px + .02, py + .09, px - .09, py + .02], i % 2 ? '#ffd24a' : '#d99a2c', .025); }
        if (t === 5) for (const [dx, dy, r] of [[.32, .4, .17], [.66, .34, .2], [.52, .66, .15]]) { poly([x + dx - r, y + dy - r * .3, x + dx - r * .5, y + dy - r, x + dx + r * .5, y + dy - r, x + dx + r, y + dy - r * .3, x + dx, y + dy + r], '#d83a6a', .03); poly([x + dx - r * .5, y + dy - r, x + dx + r * .3, y + dy - r, x + dx, y + dy - r * .3], '#ffc0d4', 0); }
        if (t === 4) for (const [dx, dy, r] of [[.35, .5, .2], [.6, .42, .26], [.74, .6, .14]]) { poly([x + dx, y + dy - r, x + dx + r * .45, y + dy, x + dx, y + dy + r * .5, x + dx - r * .45, y + dy], '#3f9fc0', .03); poly([x + dx, y + dy - r, x + dx + r * .1, y + dy, x + dx - r * .45, y + dy], '#9fe2ee', 0); }
      }
    }
    // 通路の輪郭
    c.strokeStyle = INK; c.lineWidth = .06; c.lineCap = 'round'; c.beginPath();
    for (let y = Math.max(0, Y0 - 1); y < Y1 + 1; y++) for (let x = Math.max(0, X0 - 1); x < X1 + 1; x++) if (sn(x, y) && fl(x, y)) {
      if (!fl(x - 1, y)) { c.moveTo(x, y); c.lineTo(x, y + 1); } if (!fl(x + 1, y)) { c.moveTo(x + 1, y); c.lineTo(x + 1, y + 1); }
      if (!fl(x, y - 1)) { c.moveTo(x, y); c.lineTo(x + 1, y); } if (!fl(x, y + 1)) { c.moveTo(x, y + 1); c.lineTo(x + 1, y + 1); }
    }
    c.stroke();
    // 玉座の絨毯と入口の階段
    const [tx, ty] = DATA.THRONE;
    c.fillStyle = '#8c1a2b'; c.fillRect(tx + .15, ty - 1.4, .7, 2); c.fillStyle = '#d9a441'; c.fillRect(tx + .15, ty - 1.4, .05, 2); c.fillRect(tx + .8, ty - 1.4, .05, 2);
    for (const e of S.ents) if (e.known) for (let i = 0; i < 6; i++) { c.fillStyle = ['#fff3cf', '#f0dcb4', '#dcc29a', '#bf9f82', '#a58474', '#8a6c64'][i]; c.fillRect(e.x - .94, i * .33, 2.88, .31); }
    // 灯り
    c.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let y = Math.max(1, Y0 - 3); y < Math.min(H, Y1 + 3); y++) for (let x = Math.max(1, X0 - 3); x < Math.min(W - 1, X1 + 3); x++) {
      const t = tiles[A(x, y)]; if (isTorch(S, x, y)) glow(x + .5, y - .1, 2.4, 'rgba(255,130,50,.26)');
      if (sn(x, y)) { if (t === 4) glow(x + .5, y + .5, 1, 'rgba(70,170,200,.22)'); if (t === 5) glow(x + .5, y + .5, 1, 'rgba(230,60,110,.2)'); if (t === 7 && (x + y) % 2) glow(x + .5, y + .5, 2, 'rgba(255,90,30,.16)'); }
    }
    glow(tx + .5, ty + .3, 3.4, 'rgba(255,60,40,.3)'); for (const e of S.ents) if (e.known) glow(e.x + .5, 1, 4.5, 'rgba(255,225,160,.34)');
    // 霧のふち
    c.globalCompositeOperation = 'source-over';
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (!sn(x, y)) { c.fillStyle = '#170c11'; c.fillRect(x, y, 1.02, 1.02); } else if (![-1, 0, 1].every(b => [-1, 0, 1].every(a => !Sim.inb(x + a, y + b) || sn(x + a, y + b)))) { c.fillStyle = '#170c118c'; c.fillRect(x, y, 1.02, 1.02); } }
    c.restore();
  }
  // 入口の門。閉じると落とし格子が下りる
  function gate(ctx, x, y, e, frac) {
    c = ctx; c.save(); c.translate(x, y);
    if (e.closed) { for (let i = -7; i <= 7; i++) if (Math.abs(i) < 3 || e.w === 3 || (e.w === 2 && i > 0)) line(i * .2, -.5, i * .2, .42, frac < .35 ? '#a8604a' : '#7b838a', .05); for (const q of [-.25, .15]) line(e.w === 3 ? -1.45 : -.45, q, e.w === 1 ? .45 : 1.45, q, '#5d656c', .05); }
    for (const s of [-1.55, 1.55]) box(s - .17, -.75, .34, 1.25, .05, '#8a5648'); box(-1.75, -1, 3.5, .34, .06, '#a86a58'); c.translate(0, -.86); c.scale(.8, .8); el(0, 0, .2, .18, '#f1e6cf'); eyes(0, .01, .08, .05); c.restore();
  }
  const isUnit = k => k === 'king' || k === 'imp' || !!HERO[k] || !!MON[k];
  function icon(cv, k, px) {
    const r = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = px * r; cv.style.width = cv.style.height = px + 'px';
    const x = cv.getContext('2d'), s = px * r;
    const big = k === 'dragon' ? .58 : k === 'minotaur' || k === 'king' ? .72 : HERO[k]?.s ? .68 : .9;
    if (isUnit(k)) unit(x, k, s / 2, s * (.54 + (1 - big) * .16), s * big, { t: 1, noShadow: true }); else if (k === 'throne') throne(x, s / 2, s * .64, s * .66, 0, 1);
    else if (OBJ[k]) obj(x, k, s / 2, s / 2, s * .92, { t: 1 }); else glyph(x, k, s);
  }
  // 道具・魔法のアイコン
  function glyph(ctx, k, s) {
    c = ctx; c.save(); c.translate(s / 2, s / 2); c.scale(s, s);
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
  return { unit, obj, throne, torch, terrain, isTorch, gate, icon, isUnit, flame(ctx, x, y, s, t) { c = ctx; c.save(); c.translate(x, y); c.scale(s, s); flameShape(0, 0, 1, t); c.restore(); } };
})();
