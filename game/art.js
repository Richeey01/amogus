import { cosmetics as looks, cosmeticById } from '../shared/cosmetics.js';

const frameCount = 8;
const sprites = looks.map(({sprite}) => {
  const image = new Image();
  const ready = new Promise(resolve => {
    image.onload = resolve;
    image.onerror = resolve;
  });
  image.src = '/sprites/' + sprite + '-run.png';
  return {image,ready};
});

export const spritesReady = Promise.all(sprites.map(sprite => sprite.ready));

export function crew(ctx, x, y, style = 0, {flip = false, frame = 0, vacant = false} = {}) {
  const styleId = typeof style === 'string' ? style : (looks[style]?.id ?? 'red-shirt');
  const index = Math.max(0,looks.findIndex(item => item.id === styleId));
  const look = cosmeticById[styleId] ?? looks[0];
  const {image} = sprites[index] ?? sprites[0];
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
    if (styleId === 'blue-shirt') ctx.filter = 'hue-rotate(175deg) saturate(1.4)';
    ctx.drawImage(image,(frame % frameCount)*width,flip ? height : 0,width,height,
      Math.round(x+(20-width)/2),y+20-height,width,height);
    ctx.filter = 'none';
    paintLook(ctx,x,y,look);
  }
  ctx.restore();
}

function paintLook(ctx,x,y,look) {
  const colors = {scarf:'#f2b84b',armor:'#4c6c83',vest:'#f2a83b',suit:'#54b8a4',tie:'#cc4545',coat:'#714c39',overalls:'#527cb2',blue:'#438ce0',cape:'#713f9c'};
  ctx.fillStyle = colors[look.clothes] ?? '#d7d8df';
  if (look.clothes === 'scarf') { ctx.fillRect(x+7,y+8,6,2); ctx.fillRect(x+11,y+9,2,4); }
  else if (look.clothes === 'tie' || look.clothes === 'cape') { ctx.fillRect(x+9,y+8,2,6); if (look.clothes === 'cape') ctx.fillRect(x+4,y+9,2,7); }
  else { ctx.fillRect(x+7,y+10,6,6); ctx.fillStyle = '#17202c'; ctx.fillRect(x+8,y+11,1,2); }
  ctx.fillStyle = '#f4d77a';
  if (look.accessory === 'badge') ctx.fillRect(x+12,y+11,2,2);
  if (look.accessory === 'pocket') ctx.fillRect(x+11,y+13,2,2);
  if (look.accessory === 'wrench') { ctx.fillRect(x+3,y+14,2,5); ctx.fillRect(x+2,y+14,4,1); }
  if (look.accessory === 'tank' || look.accessory === 'backpack') { ctx.fillStyle = '#718493'; ctx.fillRect(x+3,y+10,3,7); }
  if (look.accessory === 'antenna') { ctx.fillRect(x+9,y+3,1,4); ctx.fillRect(x+8,y+2,3,1); }
  if (look.accessory === 'monocle') { ctx.strokeStyle = '#f4d77a'; ctx.strokeRect(x+12,y+6,3,3); }
  if (look.pet) {
    const color = {drone:'#69d4d0',bot:'#e0bd58',ghost:'#d5d8e6',cat:'#e6a271'}[look.pet];
    ctx.fillStyle = color; ctx.fillRect(x+1,y+15,4,4); ctx.fillStyle = '#20232c'; ctx.fillRect(x+2,y+16,1,1); ctx.fillRect(x+4,y+16,1,1);
    if (look.pet === 'cat') { ctx.fillStyle = color; ctx.fillRect(x+1,y+13,1,2); ctx.fillRect(x+4,y+13,1,2); }
    if (look.pet === 'ghost') { ctx.fillStyle = '#20232c'; ctx.fillRect(x+2,y+16,1,1); ctx.fillRect(x+4,y+16,1,1); }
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
