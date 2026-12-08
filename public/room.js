import { crew, starNoise } from './art.js';
import { defaultVision, withinVision } from './vision.js';
import { lobbyFloor as floor, cargo, rooms, tables, shipEquipment, fieldSize, move, spawnPoint } from './map.js';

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

function fieldBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = fieldSize.width; canvas.height = fieldSize.height;
  const c = canvas.getContext('2d');
  rect(c,0,0,canvas.width,canvas.height,'#514b40');
  // Packed dirt, concrete paths, and timber barricades.
  for(let y=5;y<canvas.height;y+=13) for(let x=(y%2?8:15);x<canvas.width;x+=31) {
    rect(c,x,y,2,1,'#716958'); rect(c,x+12,y+4,3,1,'#3f3c35');
  }
  for(const [x,y,w,h] of [[8,18,185,8],[510,12,195,8],[8,414,240,9],[470,421,236,8],[7,54,8,115],[7,286,8,125],[705,38,8,111],[705,220,8,196]]) {
    rect(c,x,y,w,h,'#302f2b'); rect(c,x+2,y+2,w-4,h-4,'#8c795e');
    for(let dx=5;dx<w-5;dx+=18) rect(c,x+dx,y+2,3,h-4,'#aa9471');
  }
  for(const {floor} of rooms) {
    polygon(c,floor,'#383630'); c.strokeStyle='#25231f'; c.lineWidth=10; c.stroke();
    c.strokeStyle='#a09279'; c.lineWidth=4; c.stroke();
  }
  const tint={RED:'#9c5547',BLU:'#4c7691',NEUTRAL:'#738575'};
  for(const {floor,color} of rooms) {
    polygon(c,floor,color);
    c.save(); c.clip();
    for(let x=0;x<canvas.width;x+=24) line(c,x,0,x,canvas.height,'#25221e28');
    for(let y=0;y<canvas.height;y+=18) line(c,0,y,canvas.width,y,'#d6c6a318');
    c.restore();
  }
  // Distinctive room furniture, monitors, vents and doors make each branch legible.
  for(const [x,y,w,h] of [[34,67,46,35],[29,202,47,34],[44,345,58,43],[38,85,15,49],[270,30,22,12],[419,31,22,12],[538,48,48,30],[630,175,34,22],[639,267,49,24],[628,365,40,30],[495,350,50,28],[296,278,35,26],[365,278,38,26],[177,194,18,21],[39,223,24,28],[179,348,45,36]]) {
    rect(c,x-3,y-3,w+6,h+6,'#302c27'); rect(c,x,y,w,h,'#77664f');
    rect(c,x+3,y+3,w-6,3,'#b39a70');
    for(let dx=8;dx<w-5;dx+=12) rect(c,x+dx,y+7,2,h-14,'#514735');
  }
  // Cafeteria tables and marked door frames create the central visual landmark.
  for(const [x,y] of tables) {
    c.fillStyle='#343c4b'; c.beginPath(); c.ellipse(x,y+4,18,11,0,0,Math.PI*2); c.fill();
    c.fillStyle='#8b9caf'; c.beginPath(); c.ellipse(x,y,17,10,0,0,Math.PI*2); c.fill();
    c.fillStyle='#bec9ca'; c.beginPath(); c.ellipse(x,y-2,13,7,0,0,Math.PI*2); c.fill();
    rect(c,x-3,y-4,6,3,'#d5c681');
  }
  for(const [x,y] of [[103,100],[219,83],[450,83],[388,187],[203,171],[127,291],[286,361],[472,274],[487,359],[610,206],[662,246],[665,335],[141,228],[232,290]]) {
    rect(c,x-5,y-7,10,14,'#343c45'); rect(c,x-3,y-5,6,10,'#a9b1ae');
    rect(c,x-2,y-3,4,6,'#546b77');
  }
  // Task stations spread from the engines through the right hand branches.
  for(const {kind,x,y,w,h,team} of shipEquipment) {
    const col=tint[team]||'#839280';
    if(kind==='intel') {
      rect(c,x-3,y-h-3,w+6,h+6,'#342d27'); rect(c,x,y-h,w,h,'#c3a974');
      rect(c,x+3,y-h+2,w-6,h-4,col); rect(c,x+5,y-h+4,w-10,2,'#f0d89f');
    } else if(kind==='generator') {
      rect(c,x-2,y-h-3,w+4,h+5,'#333b3a'); rect(c,x,y-h,w,h,'#596a5d');
      for(let i=3;i<w-2;i+=6) { rect(c,x+i,y-h-2,3,h,'#c8b373'); rect(c,x+i+1,y-h+1,1,h-5,'#efe0a0'); }
    } else {
      rect(c,x-2,y-h-3,w+4,h+5,'#493f37'); rect(c,x,y-h,w,h-2,'#8e8069');
      rect(c,x+3,y-h+2,w-6,h-6,col); rect(c,x+5,y-h+4,w-10,1,'#d8d5b3');
      rect(c,x+w-4,y-3,2,2,'#f3d46e');
    }
    c.fillStyle='#f4edcf'; c.font='bold 6px Consolas,monospace'; c.textAlign='center';
    c.fillText(kind==='generator'?'POWER':'TASK',x+w/2,y-h-5);
  }
  for(const {name,label:[x,y]} of rooms) {
    if(name==='HALL') continue;
    c.font='bold 8px Consolas,monospace'; c.textAlign='center';
    const width=Math.ceil(c.measureText(name.toUpperCase()).width)+10;
    rect(c,Math.round(x-width/2),y-9,width,12,'#20252ae8');
    c.fillStyle='#f1e4c2'; c.fillText(name.toUpperCase(),x,y);
  }
  return canvas;
}

export function startRoom(canvas, paused, sendInput, showInteraction) {
  const ctx = canvas.getContext('2d');
  const backgrounds = {lobby:backdrop(), match:fieldBackdrop()};
  const practice = {x:231,y:158,seat:0,faceLeft:false,moving:false};
  const pressed = new Set();
  const keyMap = { KeyW:'up', ArrowUp:'up', KeyS:'down', ArrowDown:'down', KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right' };
  let ownSeat = null, phase = 'lobby', round = 0;
  let players = [], snapshotTime = 0, lastFrame = performance.now();
  let lastDx = 0, lastDy = 0, lastSent = 0;
  let nearLaptop = false;
  let visionRadius = defaultVision;
  let viewportWidth = canvas.width, viewportHeight = canvas.height;
  new ResizeObserver(([{contentRect}]) => {
    if (!contentRect.width || !contentRect.height) return;
    const resolution = Math.min(1,960/contentRect.width,720/contentRect.height);
    viewportWidth = Math.max(1,Math.round(contentRect.width*resolution));
    viewportHeight = Math.max(1,Math.round(contentRect.height*resolution));
  }).observe(canvas);
  const laptops = {
    lobby: [{x:332,y:109,depth:130}],
    match: [{x:108,y:367,depth:372},{x:675,y:379,depth:384}]
  };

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
    crew(ctx,0,0,player.seat,{flip:player.faceLeft,frame:player.moving ? Math.floor(now/90) : 0});
    ctx.restore();
    if (!player.nick) return;
    ctx.font = 'bold 8px "Segoe UI", sans-serif';
    ctx.textAlign='center';
    const labelY = y-Math.round(20*scale)-3;
    const width = Math.ceil(ctx.measureText(player.nick).width)+6;
    rect(ctx,Math.round(x-width/2),labelY-8,width,11,'#161820dd');
    ctx.fillStyle = player.seat === ownSeat ? '#ffdc64' : '#f1f3f2';
    ctx.fillText(player.nick,x,labelY);
  }
  function draw(now,local) {
    if (canvas.width !== viewportWidth || canvas.height !== viewportHeight) {
      canvas.width = viewportWidth;
      canvas.height = viewportHeight;
    }
    const centerX = canvas.width/2, centerY = canvas.height/2;
    const zoom = Math.max(canvas.width/340,canvas.height/230);
    const focus = local ?? practice;
    const camera = {x:focus.displayX ?? focus.x,y:focus.displayY ?? focus.y};
    rect(ctx,0,0,canvas.width,canvas.height,'#090a0e');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(centerX,centerY);
    ctx.scale(zoom,zoom);
    ctx.translate(-camera.x,-camera.y);
    ctx.drawImage(backgrounds[phase],0,0);
    const actors = players.length ? players : [practice];
    const ordered = phase === 'lobby' ? cargo.map(box => ({y:box.y,draw:() => crate(ctx,box)})) : [];
    for (const {x,y,depth} of laptops[phase]) ordered.push({y:depth,draw:() => {
      rect(ctx,x-9,y-10,18,12,'#131927');
      rect(ctx,x-7,y-8,14,8,nearLaptop ? '#72cbd1' : '#416a7c');
      rect(ctx,x-5,y-6,8,1,'#b9ede1');
      rect(ctx,x-5,y-4,4,1,'#96c9c8');
      rect(ctx,x-11,y+2,22,3,'#919fb2');
      rect(ctx,x-10,y+5,20,1,'#252d3f');
    }});
    for (const actor of actors) {
      const position = {x:actor.displayX ?? actor.x,y:actor.displayY ?? actor.y};
      if (phase === 'match' && !withinVision(camera,position,visionRadius)) continue;
      ordered.push({y:position.y,draw:() => character(actor,now)});
    }
    ordered.sort((a,b) => a.y-b.y).forEach(item => item.draw());
    ctx.restore();
    if (phase === 'match') {
      const radius = visionRadius*zoom;
      const fog = ctx.createRadialGradient(centerX,centerY,radius*0.76,centerX,centerY,radius);
      fog.addColorStop(0,'#090a0e00');
      fog.addColorStop(1,'#090a0e');
      rect(ctx,0,0,canvas.width,canvas.height,fog);
    }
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
    const inRange = Boolean(local && laptops[phase].some(({x,depth}) => Math.hypot(local.x-x,local.y-depth) <= 42));
    if (nearLaptop !== inRange) { nearLaptop = inRange; showInteraction(inRange); }
    draw(now,local); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    canUseLaptop() { return nearLaptop; },
    setVision(radius) { visionRadius=radius; },
    startSolo(radius) {
      stopInput();
      ownSeat=null;
      players=[];
      phase='match';
      visionRadius=radius;
      Object.assign(practice,spawnPoint('match',0),{faceLeft:false,moving:false});
    },
    setSeat(value) { ownSeat=value; stopInput(); },
    setWorld(world) {
      const sameMap = round === world.round && phase === world.phase;
      if (!sameMap) stopInput();
      phase=world.phase; round=world.round; snapshotTime=performance.now();
      visionRadius=world.visionRadius ?? defaultVision;
      players = world.players.map(player => {
        const old = sameMap && players.find(p => p.seat===player.seat && p.nick===player.nick);
        const fromX = old ? old.displayX : player.x, fromY = old ? old.displayY : player.y;
        return {...player,fromX,fromY,displayX:fromX,displayY:fromY};
      });
    }
  };
}
