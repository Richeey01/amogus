const frameCount = 8;
const sprites = ['red-shirt','gray-helmet','hard-hat','gas-mask'].map(name => {
  const image = new Image();
  const ready = new Promise(resolve => {
    image.onload = resolve;
    image.onerror = resolve;
  });
  image.src = '/sprites/' + name + '-run.png';
  return {image,ready};
});

export const spritesReady = Promise.all(sprites.map(sprite => sprite.ready));

export function crew(ctx, x, y, seat = 0, {flip = false, frame = 0, vacant = false} = {}) {
  const {image} = sprites[seat];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (vacant) {
    ctx.fillStyle = '#555d6e';
    ctx.fillRect(x+7,y+3,6,6);
    ctx.fillRect(x+5,y+11,10,7);
  } else if (image.naturalWidth) {
    const width = image.naturalWidth / frameCount;
    const height = image.naturalHeight / 2;
    // Aktan's sheets have right-facing frames above the left-facing frames.
    ctx.drawImage(image,(frame % frameCount)*width,flip ? height : 0,width,height,
      Math.round(x+(20-width)/2),y+20-height,width,height);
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
