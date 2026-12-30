// 効果音(WebAudio 合成)。iPad Safari では最初のタップ後に再生が許可される。
const Sound = (() => {
  let ac = null, on = true; const last = {};
  try { on = localStorage.getItem('maou.sound') !== '0'; } catch {}
  const DEF = { // 波形, 開始Hz, 終了Hz, 長さ, 音量
    slash: ['sawtooth', 320, 120, .07, .05], claw: ['sawtooth', 480, 90, .1, .07], trap: ['square', 160, 60, .12, .07], boom: ['triangle', 150, 40, .25, .18],
    kill: ['square', 420, 90, .16, .06], dig: ['triangle', 190, 70, .08, .16], place: ['triangle', 260, 420, .1, .14], gold: ['sine', 880, 1320, .12, .08], up: ['sine', 440, 990, .22, .1],
    gate: ['square', 90, 60, .3, .07], err: ['square', 140, 110, .12, .05], core: ['sawtooth', 110, 45, .3, .14], boss: ['sawtooth', 90, 55, .9, .14], start: ['sawtooth', 130, 260, .5, .09], level: ['sine', 520, 1560, .4, .12], cast: ['sawtooth', 700, 80, .3, .08], win: ['triangle', 392, 784, .7, .15],
  };
  function unlock() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} }
  function play(k) {
    const d = DEF[k]; if (!on || !d || !ac || ac.state !== 'running') return;
    const t = ac.currentTime; if (t - (last[k] ?? -1) < .06) return; last[k] = t;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = d[0];
    o.frequency.setValueAtTime(d[1], t); o.frequency.exponentialRampToValueAtTime(d[2], t + d[3]);
    g.gain.setValueAtTime(d[4], t); g.gain.exponentialRampToValueAtTime(.0001, t + d[3]);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d[3] + .02);
  }
  addEventListener('pointerup', unlock); addEventListener('keydown', unlock);
  return { play, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('maou.sound', on ? '1' : '0'); } catch {} } };
})();
