// Foot positions, walkable floors and furniture are shared by the simulation and the canvas.
export const lobbyFloor = [[79,117],[122,86],[338,86],[385,117],[399,173],[369,199],[342,212],[121,212],[89,198],[64,174]];
export const cargo = [{ x:114, y:158, w:30, h:21 }, { x:135, y:176, w:36, h:24 }, { x:316, y:130, w:30, h:21 }];

function roomFloor(left,top,right,bottom,cut) {
  return [[left+cut,top],[right-cut,top],[right,top+cut],[right,bottom-cut],
    [right-cut,bottom],[left+cut,bottom],[left,bottom-cut],[left,top+cut]];
}
export const rooms = [
  { name:'Столовая', floor:roomFloor(112,37,352,113,13), label:[232,30], color:'#637685' },
  { name:'Электрика', floor:roomFloor(22,159,185,237,10), label:[97,152], color:'#6b7165' },
  { name:'Админка', floor:roomFloor(279,159,442,237,10), label:[359,152], color:'#6b647a' }
];
export const passages = [
  [[218,103],[246,103],[246,195],[218,195]],
  [[168,181],[296,181],[296,205],[168,205]]
];
export const tables = [[162,68],[302,68]];
export const shipEquipment = [
  {kind:'generator', x:75, y:214, w:32, h:13},
  {kind:'console', x:345, y:216, w:44, h:15}
];
const shipFloors = [...rooms.map(room => room.floor), ...passages];
const lobbySpawns = [[194,144],[268,144],[209,176],[260,176]];
const shipSpawns = [[201,72],[260,72],[201,99],[260,99]];

export function spawnPoint(phase,seat) {
  const [x,y] = (phase === 'match' ? shipSpawns : lobbySpawns)[seat];
  return { x,y };
}

function inside(points,x,y) {
  let hit = false;
  for (let i=0,j=points.length-1; i<points.length; j=i++) {
    const [ax,ay] = points[i], [bx,by] = points[j];
    if ((ay>y) !== (by>y) && x < (bx-ax)*(y-ay)/(by-ay)+ax) hit = !hit;
  }
  return hit;
}

function canStand(phase,x,y) {
  if (phase === 'match') {
    const onFloor = (px,py) => shipFloors.some(shape => inside(shape,px,py));
    return onFloor(x-4,y-2) && onFloor(x+4,y+2)
      && !tables.some(([tx,ty]) => ((x-tx)/18)**2 + ((y-ty)/8)**2 < 1)
      && !shipEquipment.some(box => x>box.x-3 && x<box.x+box.w+3 && y>box.y-box.h && y<box.y+2);
  }
  return inside(lobbyFloor,x-6,y-2) && inside(lobbyFloor,x+6,y+2)
    && !cargo.some(box => x>box.x-6 && x<box.x+box.w+10 && y>box.y-9 && y<box.y+4);
}

export function move(phase, player, dx, dy, seconds) {
  const distance = Math.hypot(dx,dy);
  if (!distance) return;
  const step = 70 * seconds / distance;
  if (canStand(phase,player.x+dx*step,player.y)) player.x += dx*step;
  if (canStand(phase,player.x,player.y+dy*step)) player.y += dy*step;
  if (dx) player.faceLeft = dx < 0;
}
