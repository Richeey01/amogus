// Each character is one pixel in the suit sprite.
const suit = [
  '......ooooooo.......',
  '.....omhhhhhmmo.....',
  '....omhhhhhhhmmo....',
  '...omhhhhhhhhhmmo...',
  '...omvvvwwwvvvmmo...',
  '....ommmmmmmmmo.....',
  '..ooommmmoommmmooo..',
  '.oddommmmoommmmddoo.',
  'oddommmmmmmmmmmdddo.',
  'oddommmmmmmmmmmmdddo',
  '.oddommmmoommmmddo..',
  '..oddommmoommmddo...',
  '...oddddo..odddo.....',
  '...oddddo..odddo.....',
  '..ooddddo..oddddoo...',
  '..odddddo..odddddo...',
  '..odddddo..odddddo...',
  '...ooooo....ooooo....',
  '...ooooo....ooooo....',
  '....................',
];
export const palettes = [
  ['#d93546','#ff6262','#831f3e'], ['#36c9d5','#8aeee9','#24798b'],
  ['#94be46','#cdeb72','#52753b'], ['#9470d5','#c2a1fb','#5c4083']
];
export function crew(ctx, x, y, seat = 0, options = {}) {
  const vacant = options.vacant;
  const [m,h,d] = options.team === 'BLU' ? ['#3979c5','#8dc2ff','#244d82']
    : options.team === 'RED' ? ['#d93546','#ff6262','#831f3e'] : palettes[seat] || palettes[0];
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

const glyphs = {
  Р:[30,17,17,30,16,16,16], Т:[31,4,4,4,4,4,4], Я:[15,17,17,15,5,9,17],
  A:[14,17,17,31,17,17,17], M:[17,27,31,21,17,17,17], O:[14,17,17,17,17,17,14],
  N:[17,25,25,21,19,19,17], G:[14,17,16,23,17,17,14], U:[17,17,17,17,17,17,14],
  S:[15,16,16,14,1,1,30], ' ':[0,0,0,0,0,0,0],
  Л:[7,9,9,9,9,17,17], О:[14,17,17,17,17,17,14], Б:[31,16,16,30,17,17,30],
  И:[17,17,19,21,25,17,17], Э:[14,17,1,15,1,17,14], К:[17,18,20,24,20,18,17],
  П:[31,17,17,17,17,17,17], А:[14,17,17,31,17,17,17], Ж:[21,21,21,14,21,21,21]
};
export function pixelWords() {
  for (const label of document.querySelectorAll('[data-pixel]')) {
    const text = label.dataset.pixel;
    const canvas = document.createElement('canvas');
    canvas.width = text.length * 6 - 1;
    canvas.height = 7;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f4f3ea';
    [...text].forEach((char,i) => glyphs[char].forEach((row,y) => {
      for (let x = 0; x < 5; x++) if (row & (16 >> x)) ctx.fillRect(i*6+x,y,1,1);
    }));
    canvas.setAttribute('aria-hidden', 'true');
    label.setAttribute('aria-label', label.textContent);
    label.replaceChildren(canvas);
  }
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
