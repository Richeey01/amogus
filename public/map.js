// The Skeld-inspired layout: a large central hub with uneven branches and
// narrower hallways. These same polygons drive both drawing and collisions.
const box=(x1,y1,x2,y2)=>[[x1,y1],[x2,y1],[x2,y2],[x1,y2]];
const scalePoint=([x,y])=>[Math.round(x*720/464),Math.round(y*440/260)];
export const lobbyFloor=[[79,117],[122,86],[338,86],[385,117],[399,173],[369,199],[342,212],[121,212],[89,198],[64,174]].map(scalePoint);
export const cargo=[{x:114,y:158,w:30,h:21},{x:135,y:176,w:36,h:24},{x:316,y:130,w:30,h:21}].map(b=>({...b,x:Math.round(b.x*720/464),y:Math.round(b.y*440/260),w:Math.round(b.w*720/464),h:Math.round(b.h*440/260)}));

export const rooms=[
  {name:'RED WORKSHOP',floor:box(18,40,111,163),label:[65,61],color:'#786654'},
  {name:'RED INTELLIGENCE',floor:box(119,35,236,116),label:[177,49],color:'#895e53'},
  {name:'MIDFIELD',floor:box(258,18,453,132),label:[355,34],color:'#777064'},
  {name:'BLU WORKSHOP',floor:box(518,35,654,141),label:[586,49],color:'#687d8b'},
  {name:'BLU COURTYARD',floor:box(579,157,694,236),label:[636,170],color:'#637783'},
  {name:'BLU UNDERPASS',floor:box(614,249,707,318),label:[660,263],color:'#596f7d'},
  {name:'BLU SPAWN',floor:box(611,338,704,426),label:[657,352],color:'#54708a'},
  {name:'BLU INTELLIGENCE',floor:box(482,330,589,419),label:[535,344],color:'#4c667e'},
  {name:'CENTRAL DEPOT',floor:box(278,246,421,370),label:[349,260],color:'#827865'},
  {name:'CONTROL ROOM',floor:box(477,198,605,301),label:[541,212],color:'#766b64'},
  {name:'POWER ROOM',floor:box(166,327,260,420),label:[213,342],color:'#716853'},
  {name:'RED SPAWN',floor:box(35,326,145,422),label:[90,341],color:'#806b56'},
  {name:'RED ARMORY',floor:box(138,176,233,248),label:[185,190],color:'#74645b'},
  {name:'RED BASE',floor:box(18,181,127,281),label:[72,195],color:'#89645a'},
  {name:'HALL',floor:box(98,91,145,116),label:[121,102],color:'#737b81'},
  {name:'HALL',floor:box(224,73,278,101),label:[251,84],color:'#737b81'},
  {name:'HALL',floor:box(444,74,535,103),label:[490,85],color:'#737b81'},
  {name:'HALL',floor:box(362,126,399,207),label:[381,162],color:'#737b81'},
  {name:'HALL',floor:box(191,111,218,184),label:[204,147],color:'#737b81'},
  {name:'HALL',floor:box(105,243,137,338),label:[121,289],color:'#737b81'},
  {name:'HALL',floor:box(241,346,298,375),label:[269,360],color:'#737b81'},
  {name:'HALL',floor:box(405,254,497,294),label:[451,274],color:'#737b81'},
  {name:'HALL',floor:box(390,344,501,375),label:[445,359],color:'#737b81'},
  {name:'HALL',floor:box(573,190,616,221),label:[594,205],color:'#737b81'},
  {name:'HALL',floor:box(644,228,673,261),label:[658,244],color:'#737b81'},
  {name:'HALL',floor:box(647,311,678,345),label:[662,326],color:'#737b81'},
  {name:'HALL',floor:box(110,218,155,239),label:[132,229],color:'#737b81'},
  {name:'HALL',floor:box(151,233,205,335),label:[178,284],color:'#737b81'},
  {name:'HALL',floor:box(209,222,247,345),label:[228,283],color:'#737b81'},
  {name:'HALL',floor:box(381,168,501,198),label:[441,183],color:'#737b81'},
  {name:'HALL',floor:box(457,185,492,270),label:[474,227],color:'#737b81'},
  {name:'HALL',floor:box(565,284,625,310),label:[595,297],color:'#737b81'},
  {name:'HALL',floor:box(570,362,632,390),label:[601,376],color:'#737b81'}
];
export const passages=[];
export const tables=[[353,84],[311,75],[398,70]];
export const teamBases={RED:{x:205,y:68},BLU:{x:565,y:390}};
// Task landmarks are distributed across branches so routes cross the central hub.
export const shipEquipment=[
  {kind:'generator',x:36,y:151,w:28,h:14,area:'RED WORKSHOP'},
  {kind:'intel',x:130,y:96,w:30,h:15,area:'RED INTELLIGENCE',team:'RED'},
  {kind:'console',x:280,y:116,w:31,h:15,area:'MIDFIELD'},
  {kind:'console',x:552,y:128,w:31,h:15,area:'BLU WORKSHOP'},
  {kind:'console',x:638,y:218,w:30,h:15,area:'BLU COURTYARD'},
  {kind:'console',x:673,y:301,w:26,h:14,area:'BLU UNDERPASS'},
  {kind:'generator',x:661,y:408,w:27,h:14,area:'BLU SPAWN'},
  {kind:'intel',x:500,y:402,w:30,h:14,area:'BLU INTELLIGENCE',team:'BLU'},
  {kind:'console',x:530,y:285,w:32,h:15,area:'CONTROL ROOM'},
  {kind:'generator',x:360,y:356,w:29,h:14,area:'CENTRAL DEPOT'},
  {kind:'console',x:185,y:405,w:31,h:15,area:'POWER ROOM'},
  {kind:'generator',x:52,y:407,w:29,h:14,area:'RED SPAWN'},
  {kind:'console',x:30,y:263,w:30,h:14,area:'RED BASE'},
  {kind:'console',x:177,y:232,w:30,h:14,area:'RED ARMORY'}
];
const floors=rooms.map(room=>room.floor);
export function spawnPoint(phase,seat) {
  const lobby=[[194,144],[268,144],[209,176],[260,176]].map(scalePoint);
  const match=[[80,360],[105,390],[630,360],[630,400]];
  const [x,y]=(phase==='match'?match:lobby)[seat];
  return {x,y};
}
function inside(points,x,y) {
  let hit=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [ax,ay]=points[i],[bx,by]=points[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
  }
  return hit;
}
function canStand(phase,x,y) {
  if(phase==='match') {
    const floor=(px,py)=>floors.some(shape=>inside(shape,px,py));
    return floor(x-5,y-3)&&floor(x+5,y+3)&&
      !tables.some(([tx,ty])=>((x-tx)/18)**2+((y-ty)/10)**2<1)&&
      !shipEquipment.some(item=>x>item.x-5&&x<item.x+item.w+5&&y>item.y-item.h-3&&y<item.y+4);
  }
  return inside(lobbyFloor,x-9,y-4)&&inside(lobbyFloor,x+9,y+4)&&
    !cargo.some(item=>x>item.x-9&&x<item.x+item.w+12&&y>item.y-14&&y<item.y+7);
}
export function move(phase,player,dx,dy,seconds) {
  const distance=Math.hypot(dx,dy); if(!distance)return;
  const step=(phase==='match'?(player.carryingFlag?76:95):70)*seconds/distance;
  if(canStand(phase,player.x+dx*step,player.y))player.x+=dx*step;
  if(canStand(phase,player.x,player.y+dy*step))player.y+=dy*step;
  if(dx)player.faceLeft=dx<0;
}
