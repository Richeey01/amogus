// Original pixel-art maintenance robot.
const suit = [
  '.........hh.........',
  '.........oo.........',
  '.........do.........',
  '.....oooooooooo.....',
  '....ohhhhhhhhhmo....',
  '...ohmmmmmmmmmmdo...',
  '...omoooooooooodo...',
  '...omovwvvvwvvodo...',
  '...omovvvvvvvvodo...',
  '....omooaoaaoodo....',
  '.....oooooooooo.....',
  '...oooodmmmdooooo...',
  '..odoomhhmmmdoomdo..',
  '..odoommmhmmdoodo...',
  '...ooommmmmddooo....',
  '.....odmddmddo......',
  '.....ooooooooo......',
  '.....odoooodoo......',
  '....omdo..odmo......',
  '....oooo..oooo......',
];
export const palettes = [
  ['#d93546','#ff6262','#831f3e'], ['#36c9d5','#8aeee9','#24798b'],
  ['#94be46','#cdeb72','#52753b'], ['#9470d5','#c2a1fb','#5c4083']
];
export function crew(ctx, x, y, seat = 0, options = {}) {
  const vacant = options.vacant;
  const [m,h,d] = palettes[seat] || palettes[0];
  const colors = vacant ? { o:'#555866', m:'#30323d', h:'#383b47', d:'#2c2e38', v:'#474a58', w:'#545867', a:'#414551' } :
    { o:'#16151e', m, h, d, v:'#9ad5dc', w:'#e6faf2', a:'#548090' };
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  if (options.flip) { ctx.translate(20,0); ctx.scale(-1,1); }
  for (const [row, line] of suit.entries()) {
    for (let col = 0; col < line.length; col++) {
      const color = colors[line[col]];
      if (!color) continue;
      ctx.fillStyle = color;
      // Stagger the boots on alternating walking frames.
      const step = options.step && row > 16 && col < 10 ? 1 : 0;
      ctx.fillRect(col, row - step, 1, 1);
    }
  }
  ctx.restore();
}


export function starNoise(ctx, w, h, seed, count) {
  let state = seed;
  const random = () => { state = (Math.imul(1664525,state) + 1013904223) >>> 0; return state / 4294967296; };
  const colors = ['#454653','#626474','#2d303b','#868995','#373b48','#b0adad'];
  for (let i = 0; i < count; i++) {
    const x = Math.floor(random()*w), y = Math.floor(random()*h);
    ctx.fillStyle = colors[Math.floor(random()*colors.length)];
    ctx.fillRect(x,y,1,1);
    if (i % 31 === 0) {
      ctx.fillStyle = '#515463';
      ctx.fillRect(x-1,y,3,1); ctx.fillRect(x,y-1,1,3);
      ctx.fillStyle = '#bababa'; ctx.fillRect(x,y,1,1);
    }
  }
}
