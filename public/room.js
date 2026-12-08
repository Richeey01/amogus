import { crew, starNoise } from './art.js';
import { lobbyFloor as floor, cargo, rooms, passages, tables, shipEquipment, move, spawnPoint } from './map.js';

function polygon(ctx, points, color, outline) {
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = 2; ctx.stroke(); }
}
function rect(ctx,x,y,w,h,color) { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); }
function line(ctx,x,y,ex,ey,color,width=1) {
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(ex,ey);
  ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
}
function hatch(ctx,x,y,w) {
  ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,5); ctx.clip();
  rect(ctx,x,y,w,5,'#34303a');
  for (let dx=-5;dx<w;dx+=9) polygon(ctx,[[x+dx,y+5],[x+dx+4,y],[x+dx+8,y],[x+dx+4,y+5]],'#cfab51');
  ctx.restore();
}
function door(ctx) {
  polygon(ctx,[[200,89],[200,48],[208,39],[256,39],[264,48],[264,89]],'#272a37','#181a24');
  polygon(ctx,[[205,86],[205,50],[212,44],[252,44],[259,50],[259,86]],'#656b7c');
  polygon(ctx,[[210,85],[210,53],[215,48],[249,48],[254,53],[254,85]],'#363b4b','#1e2230');
  rect(ctx,212,52,18,30,'#454b5f'); rect(ctx,234,52,17,30,'#424759');
  rect(ctx,230,49,3,36,'#1b1f2c'); rect(ctx,216,56,10,3,'#656d7b'); rect(ctx,237,56,10,3,'#656d7b');
  rect(ctx,227,38,11,3,'#211d29'); rect(ctx,229,38,7,2,'#f09465');
  for (const x of [202,258]) for (const y of [49,62,76]) rect(ctx,x,y,2,2,'#9a9aaa');
  hatch(ctx,205,86,55);
}
function wallPanel(ctx,x,y) {
  rect(ctx,x,y,28,22,'#232733'); rect(ctx,x+2,y+2,24,17,'#4a5060');
  for(let i=0;i<4;i++) { rect(ctx,x+5,y+5+i*3,16,1,'#242936'); rect(ctx,x+6,y+6+i*3,15,1,'#677080'); }
  rect(ctx,x+23,y+3,2,2,'#8b91a0');
}
function sideSeat(ctx,x,y,mirror) {
  ctx.save(); ctx.translate(x,y); if(mirror) ctx.scale(-1,1);
  polygon(ctx,[[-10,-8],[7,-12],[12,-9],[13,7],[5,12],[-8,9]],'#282c3b','#1c202a');
  polygon(ctx,[[-8,-8],[6,-11],[8,-9],[7,-2],[-6,1]],'#515c72');
  line(ctx,-7,-7,5,-10,'#8490a0');
  polygon(ctx,[[-6,2],[9,-2],[12,4],[1,8],[-7,6]],'#67748c');
  line(ctx,-6,3,8,-1,'#8e9bad');
  rect(ctx,-9,0,3,7,'#272d3d'); rect(ctx,8,-4,3,7,'#2e3447');
  line(ctx,-4,9,-4,13,'#1b1e29',2); line(ctx,6,7,6,11,'#20242e',2); ctx.restore();
}
function crate(ctx,{x,y,w,h}) {
  const top=y-h, right=x+w, depth=7;
  polygon(ctx,[[x-3,y+1],[right-2,y+1],[right+depth+3,y-4],[right+1,y-8],[x,y-5]],'#3b3e47');
  polygon(ctx,[[x,top],[x+depth,top-5],[right+depth,top-5],[right,top]],'#8d9478','#262d31');
  polygon(ctx,[[right,top],[right+depth,top-5],[right+depth,y-5],[right,y]],'#4d594e','#272d32');
  rect(ctx,x,top,w,h,'#2a3233'); rect(ctx,x+2,top+2,w-4,h-4,'#788368');
  rect(ctx,x+5,top+5,w-10,h-10,'#515e50'); rect(ctx,x+6,top+6,w-12,2,'#414b43');
  line(ctx,x+6,top+6,right-7,y-6,'#889175',3); line(ctx,x+6,y-6,right-7,top+6,'#737f64',3);
  rect(ctx,x+2,top+2,w-4,2,'#a2a78a'); rect(ctx,x+2,top+4,2,h-7,'#8d9778');
  for(const cx of [x+3,right-5]) for(const cy of [top+3,y-5]) rect(ctx,cx,cy,2,2,'#343e38');
  line(ctx,right+3,top+1,right+3,y-4,'#68755e');
}
function backdrop() {
  const canvas=document.createElement('canvas'); canvas.width=464; canvas.height=260;
  const c=canvas.getContext('2d');
  rect(c,0,0,464,260,'#090a0e'); starNoise(c,464,260,9057,173);
  // Exterior hull, viewed from above and slightly in front.
  polygon(c,[[38,119],[55,78],[110,32],[128,25],[337,25],[356,32],[409,77],[426,118],[426,183],[398,213],[353,235],[111,235],[68,213],[38,184]],'#303440','#171923');
  polygon(c,[[42,119],[59,80],[114,35],[129,29],[335,29],[351,35],[405,80],[422,119],[422,182],[393,209],[350,230],[114,230],[72,209],[42,181]],'#707583');
  polygon(c,[[47,119],[64,82],[117,40],[131,34],[333,34],[348,40],[401,82],[417,119],[417,179],[388,204],[347,224],[117,224],[77,204],[47,178]],'#424756','#272b35');
  // Inset wall panels and their angled structural ribs.
  polygon(c,[[52,122],[69,84],[121,43],[137,38],[328,38],[344,43],[395,84],[411,122],[399,151],[367,120],[330,92],[133,92],[96,120],[64,151]],'#4e5464','#252a36');
  for (const x of [130,153,177,279,303,326]) {
    rect(c,x,42,3,45,'#383d4d'); rect(c,x+3,42,2,43,'#69707e');
  }
  for (const [x,y] of [[67,88],[78,77],[90,67],[102,57],[113,48]]) {
    line(c,x,y,x+16,y+20,'#303644',3); line(c,x+2,y,x+18,y+19,'#767d89');
    line(c,464-x,y,448-x,y+20,'#303644',3); line(c,462-x,y,446-x,y+19,'#767d89');
  }
  polygon(c,floor,'#696d79','#252935');
  c.save(); c.clip();
  // Tile joints follow the same perspective as the side walls.
  for(let i=-5;i<=5;i++) {
    line(c,232+i*31,86,232+i*48,215,'#4f5462',2);
    line(c,234+i*31,86,234+i*48,215,'#848692');
  }
  for(const y of [99,118,141,168,197]) {
    rect(c,55,y,360,2,'#505461'); rect(c,55,y+2,360,1,'#838692');
    for(let x=81;x<397;x+=49) { rect(c,x,y+4,2,1,'#414652'); rect(c,x+4,y+4,1,1,'#9b9ba3'); }
  }
  // Faded landing guide and inset floor grilles.
  for (const [x,y,dx,dy] of [[176,131,12,0],[176,131,0,7],[280,131,-12,0],[280,131,0,7],[170,178,13,0],[170,178,1,-8],[288,178,-13,0],[288,178,-1,-8]]) {
    line(c,x,y,x+dx,y+dy,'#aaa994',2);
  }
  for(const [x,y] of [[177,106],[267,184],[98,173]]) {
    rect(c,x,y,18,6,'#343947'); for(let i=2;i<17;i+=3) rect(c,x+i,y+1,1,4,'#686e7b');
  }
  c.restore();
  wallPanel(c,162,50); wallPanel(c,277,50); door(c);
  for(const x of [132,311]) {
    rect(c,x,44,20,4,'#292f3b'); rect(c,x+2,45,15,2,'#b8d1d0');
    rect(c,x,69,19,10,'#383f4e'); rect(c,x+2,70,15,6,'#586070');
  }
  // Wall-mounted jump seats and side rails.
  for(const [x,y] of [[117,87],[99,102],[82,119],[75,141]]) {
    sideSeat(c,x,y,false); sideSeat(c,464-x,y,true);
  }
  for (const x of [46,407]) {
    rect(c,x,141,10,29,'#252b37'); rect(c,x+2,145,6,19,'#536070');
    for (let y=148;y<163;y+=5) rect(c,x+3,y,4,2,'#95b8bc');
  }
  // The forward sill and boarding ramp sit below the walkable surface.
  polygon(c,[[77,187],[119,209],[345,209],[387,187],[385,198],[347,218],[117,218],[79,198]],'#545968','#282d38');
  rect(c,180,210,105,12,'#2f3542'); rect(c,182,212,101,8,'#717887');
  hatch(c,186,211,93);
  polygon(c,[[186,218],[278,218],[288,231],[176,231]],'#51596a','#262c37');
  for(let y=221;y<231;y+=3) rect(c,183-(y-221)/3|0,y,98+(y-221),1,'#858b96');
  for (const x of [123,315]) {
    rect(c,x,220,26,6,'#252c36'); rect(c,x+3,222,20,2,'#7db6b8');
  }
  return canvas;
}

function shipBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = 464; canvas.height = 260;
  const c = canvas.getContext('2d');
  rect(c,0,0,464,260,'#090a0e');
  starNoise(c,464,260,920,160);
  const areas = [...passages.map(floor => ({floor,color:'#636777'})), ...rooms];
  // Draw every hull first, then the floors so passage openings stay visible.
  for (const {floor} of areas) {
    polygon(c,floor,'#343a49');
    c.strokeStyle='#323746'; c.lineJoin='bevel'; c.lineWidth=16; c.stroke();
    c.strokeStyle='#85909c'; c.lineWidth=9; c.stroke();
    c.strokeStyle='#424956'; c.lineWidth=6; c.stroke();
  }
  for (const {floor,color} of areas) {
    polygon(c,floor,color);
    c.save(); c.clip();
    for (let x=0;x<464;x+=19) line(c,x,0,x,260,'#505662');
    for (let y=0;y<260;y+=15) {
      line(c,0,y,464,y,'#4b545f'); line(c,0,y+1,464,y+1,'#ffffff18');
    }
    c.restore();
  }
  for (const [x,y] of [[219,112],[180,189],[280,189]]) hatch(c,x,y,10);
  for (const [x,y] of tables) {
    const oval = (yy,rx,ry,color) => {
      c.fillStyle=color; c.beginPath(); c.ellipse(x,yy,rx,ry,0,0,Math.PI*2); c.fill();
    };
    oval(y+3,17,7,'#353d50'); oval(y,17,8,'#344e66');
    oval(y-2,16,7,'#83aec5'); oval(y-3,13,5,'#628fa8');
    rect(c,x-5,y-5,5,3,'#d5d1aa'); rect(c,x+5,y-2,2,2,'#35495a');
  }
  for (const x of [35,56,77]) {
    rect(c,x,160,18,16,'#333b3a'); rect(c,x+1,161,16,12,'#566158');
    for (let i=3;i<15;i+=4) {
      rect(c,x+i,164,2,6,'#232e2c'); rect(c,x+i,164+i%3,2,2,'#d4bd73');
    }
  }
  for (const [offset,tint] of [[0,'#baa05d'],[3,'#a36f68'],[6,'#565e6b']]) {
    line(c,39+offset,176,39+offset,199+offset,tint,2);
    line(c,39+offset,199+offset,26,199+offset,tint,2);
  }
  for (const x of [330,354,378]) {
    rect(c,x,159,22,13,'#2b323d'); rect(c,x+2,160,18,9,'#385e65');
    line(c,x+4,166,x+9,163,'#82c5b1'); line(c,x+9,163,x+13,165,'#82c5b1');
    rect(c,x+1,170,20,3,'#697886');
  }
  for (const {kind,x,y,w,h} of shipEquipment) {
    rect(c,x-1,y-h,w+2,h+2,'#353c48');
    if (kind === 'console') {
      rect(c,x,y-h,w,h-2,'#778995'); rect(c,x+3,y-h+2,w-6,h-6,'#2c5558');
      line(c,x+7,y-8,x+19,y-8,'#95c4a0'); line(c,x+19,y-8,x+22,y-10,'#95c4a0');
      rect(c,x+27,y-11,7,4,'#6aa3a0'); rect(c,x+w-5,y-3,2,1,'#f2d678');
    } else {
      rect(c,x,y-h,w,h-2,'#48545a');
      for (let i=2;i<w-2;i+=6) {
        rect(c,x+i,y-h-2,4,h,'#88928a'); rect(c,x+i,y-h+1,3,h-5,'#c2a15e');
        rect(c,x+i+1,y-h+2,1,h-7,'#ebc880');
      }
    }
  }
  for (const {name,label:[x,y]} of rooms) {
    c.font='bold 9px Consolas, monospace'; c.textAlign='center';
    const width=Math.ceil(c.measureText(name.toUpperCase()).width)+12;
    rect(c,Math.round(x-width/2),y-8,width,12,'#303640');
    c.fillStyle='#f2e6bb'; c.fillText(name.toUpperCase(),x,y+1);
  }
  return canvas;
}

export function startRoom(canvas, paused, sendInput, showInteraction) {
  const ctx = canvas.getContext('2d');
  const backgrounds = {lobby:backdrop(), match:shipBackdrop()};
  const practice = {x:231,y:158,seat:0,faceLeft:false,moving:false};
  const pressed = new Set();
  const keyMap = { KeyW:'up', ArrowUp:'up', KeyS:'down', ArrowDown:'down', KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right' };
  let ownSeat = null, phase = 'lobby', round = 0;
  let players = [], snapshotTime = 0, lastFrame = performance.now();
  let lastDx = 0, lastDy = 0, lastSent = 0;
  let nearLaptop = false;

  function input(now = performance.now()) {
    if (paused()) pressed.clear();
    const directions = new Set([...pressed].map(key => keyMap[key] || key));
    const dx = Number(directions.has('right')) - Number(directions.has('left'));
    const dy = Number(directions.has('down')) - Number(directions.has('up'));
    const changed = dx !== lastDx || dy !== lastDy;
    if (ownSeat !== null && (changed || ((dx || dy) && now-lastSent >= 300))) {
      sendInput(dx,dy);
      lastSent = now;
    }
    lastDx = dx; lastDy = dy;
  }
  function stopInput() { pressed.clear(); input(); }
  window.addEventListener('keydown',event => {
    if (!keyMap[event.code] || paused() || event.ctrlKey || event.altKey || event.metaKey || ['INPUT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName)) return;
    event.preventDefault(); pressed.add(event.code); input();
  });
  window.addEventListener('keyup',event => { pressed.delete(event.code); input(); });
  window.addEventListener('blur',stopInput);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stopInput(); });
  for (const button of document.querySelectorAll('[data-dir]')) {
    button.addEventListener('pointerdown',event => {
      button.setPointerCapture(event.pointerId); pressed.add(button.dataset.dir); input();
    });
    button.addEventListener('lostpointercapture',() => { pressed.delete(button.dataset.dir); input(); });
  }

  function character(player,now) {
    const scale = phase === 'match' ? 1 : 1.5;
    const x = Math.round(player.displayX ?? player.x), y = Math.round(player.displayY ?? player.y);
    ctx.fillStyle='#30343e80'; ctx.beginPath(); ctx.ellipse(x,y,8*scale,2*scale,0,0,Math.PI*2); ctx.fill();
    ctx.save();
    ctx.translate(x-Math.round(10*scale),y-Math.round(19*scale)); ctx.scale(scale,scale);
    crew(ctx,0,0,player.seat,{flip:player.faceLeft,step:player.moving && Math.floor(now/120)%2});
    ctx.restore();
    if (!player.nick) return;
    ctx.font = 'bold 8px "Segoe UI", sans-serif';
    ctx.textAlign='center';
    const labelY = y-Math.round(20*scale)-3;
    const width = Math.ceil(ctx.measureText(player.nick).width)+6;
    const labelX = Math.max(width/2+1,Math.min(canvas.width-width/2-1,x));
    rect(ctx,Math.round(labelX-width/2),labelY-8,width,11,'#161820dd');
    ctx.fillStyle = player.seat === ownSeat ? '#ffdc64' : '#f1f3f2';
    ctx.fillText(player.nick,labelX,labelY);
  }
  function draw(now) {
    ctx.drawImage(backgrounds[phase],0,0);
    const actors = players.length ? players : [practice];
    const ordered = phase === 'lobby' ? cargo.map(box => ({y:box.y,draw:() => crate(ctx,box)})) : [];
    const laptop = phase === 'lobby' ? {x:332,y:109,depth:130} : {x:302,y:65,depth:68};
    ordered.push({y:laptop.depth,draw:() => {
      const {x,y} = laptop;
      rect(ctx,x-9,y-10,18,12,'#131927');
      rect(ctx,x-7,y-8,14,8,nearLaptop ? '#72cbd1' : '#416a7c');
      rect(ctx,x-5,y-6,8,1,'#b9ede1');
      rect(ctx,x-5,y-4,4,1,'#96c9c8');
      rect(ctx,x-11,y+2,22,3,'#919fb2');
      rect(ctx,x-10,y+5,20,1,'#252d3f');
    }});
    for (const actor of actors) ordered.push({y:actor.displayY ?? actor.y,draw:() => character(actor,now)});
    ordered.sort((a,b) => a.y-b.y).forEach(item => item.draw());
  }
  function frame(now) {
    const seconds = Math.min((now-lastFrame)/1000,0.045);
    lastFrame = now; input(now);
    if (!players.length) {
      practice.moving = Boolean(lastDx || lastDy);
      move(phase,practice,lastDx,lastDy,seconds);
    }
    const t = Math.min(1,(now-snapshotTime)/50);
    for (const p of players) {
      p.displayX = p.fromX + (p.x-p.fromX)*t;
      p.displayY = p.fromY + (p.y-p.fromY)*t;
    }
    const local = ownSeat === null ? practice : players.find(player => player.seat === ownSeat);
    const [targetX,targetY] = phase === 'lobby' ? [332,130] : [302,68];
    const inRange = Boolean(local && Math.hypot(local.x-targetX,local.y-targetY) <= 42);
    if (nearLaptop !== inRange) { nearLaptop = inRange; showInteraction(inRange); }
    draw(now); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    canUseLaptop() { return nearLaptop; },
    startSolo() {
      stopInput();
      ownSeat=null;
      players=[];
      phase='match';
      Object.assign(practice,spawnPoint('match',0),{faceLeft:false,moving:false});
    },
    setSeat(value) { ownSeat=value; stopInput(); },
    setWorld(world) {
      const sameMap = round === world.round && phase === world.phase;
      if (!sameMap) stopInput();
      phase=world.phase; round=world.round; snapshotTime=performance.now();
      players = world.players.map(player => {
        const old = sameMap && players.find(p => p.seat===player.seat && p.nick===player.nick);
        const fromX = old ? old.displayX : player.x, fromY = old ? old.displayY : player.y;
        return {...player,fromX,fromY,displayX:fromX,displayY:fromY};
      });
    }
  };
}
