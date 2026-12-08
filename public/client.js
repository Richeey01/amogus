import { crew, spritesReady, starNoise } from './art.js';
import { startRoom } from './room.js';
import { defaultVision, visionRadii } from './vision.js';

const $ = id => document.getElementById(id);
const guide = $('guide');
const roleCard = $('role-card');
const fullscreen = $('fullscreen');
const laptopPanel = $('crew-hud');
const laptopButton = $('use-laptop');
const roomConfig = $('room-config');
const closeLaptop = $('close-laptop');
let screen = 'splash', solo = false, roomCode = '';
const room = startRoom($('room'),
  () => screen !== 'game' || !laptopPanel.hidden || guide.open || roleCard.open || roomConfig.open,
  sendMovement, nearby => { laptopButton.hidden = !nearby || !laptopPanel.hidden; });

function syncFullscreenButton() {
  const active = Boolean(document.fullscreenElement);
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.setAttribute('aria-pressed', String(active));
  fullscreen.title = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
  fullscreen.setAttribute('aria-label', fullscreen.title);
}
function enterFullscreen() {
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}
function openLaptop() {
  if (screen !== 'game' || !laptopPanel.hidden || guide.open || roleCard.open || !room.canUseLaptop()) return;
  laptopPanel.hidden = false;
  laptopButton.hidden = true;
  closeLaptop.focus();
}
function hideLaptop() {
  laptopPanel.hidden = true;
  laptopButton.hidden = !room.canUseLaptop();
  $('room').focus({preventScroll:true});
}

function showScreen(next) {
  screen = next;
  laptopPanel.hidden = true;
  laptopButton.hidden = next !== 'game' || !room.canUseLaptop();
  document.body.classList.toggle('playing', next === 'game');
  for (const id of ['splash','menu','multiplayer','game','closed']) $(id).hidden = id !== next;
  document.querySelector('.topbar').hidden = next === 'splash' || next === 'closed';
  render();
  if (next === 'game') $('room').focus({preventScroll:true});
  if (next === 'menu') $('solo').focus({preventScroll:true});
  if (next === 'multiplayer') $('nick').focus({preventScroll:true});
}

spritesReady.then(() => {
  for (const id of ['splash-art','menu-art']) {
    const ctx = $(id).getContext('2d');
    starNoise(ctx,104,56,36,65);
    ctx.lineWidth=1;
    ctx.strokeStyle='#747f99';
    ctx.beginPath(); ctx.ellipse(52,31,45,12,-0.32,0,Math.PI*2); ctx.stroke();
    ctx.save(); ctx.translate(32,4); ctx.scale(2,2);
    crew(ctx,0,0,1); ctx.restore();
    ctx.fillStyle='#ffdc64'; ctx.fillRect(87,22,4,4);
  }
  crew($('brand-crew').getContext('2d'),0,2);
  render();
});
function paintStars() {
  const canvas = $('stars');
  canvas.width = Math.ceil(window.innerWidth / 1.45);
  canvas.height = Math.ceil(window.innerHeight / 1.45);
  starNoise(canvas.getContext('2d'), canvas.width, canvas.height, 108, canvas.width * canvas.height / 1200);
}
window.addEventListener('resize', paintStars);
paintStars();

let session = null;
let mySeat = null;
let seats = [null,null,null,null];
let busy = false;
let phase = 'lobby', round = 0, myRole = null, sequence = 0;
let roomLimit = 4, hostSeat = null, newRoomLimit = 4;
let roomVision = defaultVision, newRoomVision = defaultVision, soloVision = defaultVision;
let configMode = 'solo';
const visionNames = ['Малый','Средний','Большой'];
for (const [index,radius] of visionRadii.entries()) {
  $('vision-radius').add(new Option(visionNames[index] + ' · ' + radius, radius));
}
try {
  const saved = Number(localStorage.getItem('orbita.soloVision'));
  if (visionRadii.includes(saved)) soloVision = saved;
} catch {}
function clearRole() {
  myRole = null;
  if (roleCard.open) roleCard.close();
  $('role-title').textContent = '';
  $('role-detail').textContent = '';
}
function sendMovement(dx,dy) {
  if (solo || !session || mySeat === null) return;
  fetch('/move',{
    method:'POST', headers:{'Content-Type':'application/json','X-Lobby-Session':session},
    body:JSON.stringify({round,dx,dy,sequence:++sequence})
  }).catch(() => {}); // The input lease expires on the server if a stop packet is lost.
}
function showError(message = '') {
  for (const id of ['error','room-error','config-error']) {
    $(id).textContent = message;
    $(id).hidden = !message;
  }
}
function render() {
  const joined = mySeat !== null;
  const count = seats.filter(nick => nick !== null).length;
  const playing = solo || phase === 'match';
  $('solo-panel').hidden = !solo;
  $('network-panel').hidden = solo;
  $('network-roster').hidden = solo;
  $('leave-solo').hidden = !solo;
  $('active-code').textContent = roomCode;
  $('active-vision').textContent = 'Радиус обзора: ' + roomVision;
  $('start').hidden = playing;
  $('start').disabled = busy || !session || count !== roomLimit;
  $('start').textContent = count === roomLimit ? 'Начать матч' : 'Ждём экипаж · ' + count + ' / ' + roomLimit;
  $('room-settings').hidden = playing || !joined || mySeat !== hostSeat;
  $('room-settings').disabled = busy;
  $('reveal').hidden = !playing;
  $('reveal').disabled = !myRole;
  $('count').textContent = count + ' / ' + roomLimit;
  $('joined').hidden = !joined;
  $('join').disabled = !session || busy || !/^[a-z0-9]{6}$/i.test($('room-input').value.trim());
  $('create-room').disabled = !session || busy;
  $('leave').disabled = busy;

  $('my-nick').textContent = seats[mySeat] ?? '';
  const list = [];
  let vacant = roomLimit - count;
  for (const [index,nick] of seats.entries()) {
    if (!nick && vacant-- <= 0) continue;
    const row = document.createElement('li');
    row.className = 'seat' + (nick ? ' filled' : '') + (index === mySeat ? ' own' : '');
    const avatar = document.createElement('canvas');
    avatar.width = 20; avatar.height = 22; avatar.setAttribute('aria-hidden','true');
    crew(avatar.getContext('2d'),0,2,index,{vacant: !nick});
    const label = document.createElement('span');
    label.textContent = nick || 'Свободное место';
    const number = document.createElement('small');
    number.textContent = index === mySeat ? 'Вы' : '0' + (index + 1);
    row.append(avatar,label,number); list.push(row);
  }
  $('seats').replaceChildren(...list);
}
function connection(online, text) {
  $('connection').classList.toggle('online',online);
  $('connection').querySelector('span').textContent = text;
}
const events = new EventSource('/events');
events.addEventListener('session',event => {
  session = JSON.parse(event.data);
  mySeat = null; busy = false;
  if (!solo) room.setSeat(null);
  connection(true,'Сервер онлайн'); render();
});
events.addEventListener('roster',event => { seats = JSON.parse(event.data); render(); });
events.addEventListener('world',event => {
  const state = JSON.parse(event.data);
  const changed = round !== state.round || phase !== state.phase;
  const nextLimit = state.limit ?? 4;
  const nextHost = state.hostSeat ?? null;
  const nextVision = state.visionRadius ?? defaultVision;
  const settingsChanged = roomLimit !== nextLimit || hostSeat !== nextHost || roomVision !== nextVision;
  roomLimit = nextLimit; hostSeat = nextHost; roomVision = nextVision;
  if (changed) {
    if (mySeat !== null && phase === 'match' && state.phase === 'lobby') {
      showError('Игрок вышел. Можно начать новый матч, когда заняты все места.');
    }
    phase = state.phase; round = state.round;
    clearRole();
  }
  if (!solo) room.setWorld(state);
  if (changed || settingsChanged) render();
});
events.addEventListener('role',event => {
  const data = JSON.parse(event.data);
  if (phase === 'match' && data.round === round) { myRole = data.role; render(); }
});
events.onerror = () => {
  const rejoin = mySeat !== null && !solo;
  session = null; mySeat = null; busy = false; seats = [null,null,null,null];
  phase = 'lobby'; round = 0; clearRole();
  roomLimit = 4; hostSeat = null; roomVision = defaultVision;
  if (roomConfig.open) roomConfig.close();
  if (!solo) {
    room.setSeat(null); room.setWorld({phase,round,players:[]});
    if (rejoin) {
      showScreen('multiplayer');
      showError('Связь потеряна. После подключения войдите в комнату снова.');
    }
  }
  connection(false,'Нет связи'); render();
};
async function action(path, body) {
  const token = session;
  if (busy || !token) return;
  busy = true; showError(); render();
  try {
    const response = await fetch(path, { method:'POST', headers:{'Content-Type':'application/json', 'X-Lobby-Session':token}, body:JSON.stringify(body) });
    const result = await response.json();
    if (session !== token) return;
    if (!response.ok) { showError(result.error); return; }
    if (path === '/join' || path === '/create-room') {
      mySeat = result.seat; roomCode = result.code;
      $('room-input').value = roomCode;
      room.setSeat(mySeat);
      showScreen('game');
    }
    if (path === '/leave') {
      mySeat = null; roomCode = ''; clearRole(); room.setSeat(null);
      showScreen('multiplayer');
    }
    if (path === '/room-settings' && roomConfig.open) roomConfig.close();
    if (path === '/start') hideLaptop();
    if (mySeat !== null && laptopPanel.hidden) $('room').focus({preventScroll:true});
  } catch {
    if (session === token) showError('Сервер не ответил. Проверьте соединение и повторите попытку.');
  } finally {
    if (session === token) { busy = false; render(); }
  }
}
$('join-form').addEventListener('submit',event => {
  event.preventDefault();
  const nick = $('nick').value;
  const code = $('room-input').value.trim();
  if (event.submitter === $('join')) action('/join',{nick,code});
  else action('/create-room',{nick,limit:newRoomLimit,visionRadius:newRoomVision});
});
$('room-input').addEventListener('input',() => { showError(); render(); });
$('room-input').addEventListener('keydown',event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  if (!$('join').disabled) $('join-form').requestSubmit($('join'));
});
function finishIntro() { if (screen === 'splash') showScreen('menu'); }
setTimeout(finishIntro,1600);
$('skip-intro').addEventListener('click',() => { enterFullscreen(); finishIntro(); });
$('solo').addEventListener('click',() => { enterFullscreen(); solo=true; room.startSolo(soloVision); showScreen('game'); });
$('leave-solo').addEventListener('click',() => { solo=false; showScreen('menu'); });
$('multi').addEventListener('click',() => { enterFullscreen(); showError(); showScreen('multiplayer'); });
$('exit').addEventListener('click',() => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  showScreen('closed');
});
fullscreen.addEventListener('click',() => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else enterFullscreen();
});
document.addEventListener('fullscreenchange',syncFullscreenButton);
syncFullscreenButton();
laptopButton.addEventListener('click',openLaptop);
closeLaptop.addEventListener('click',hideLaptop);
document.addEventListener('keydown',event => {
  if (event.code === 'KeyE' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) openLaptop();
});
$('solo-multiplayer').addEventListener('click',() => {
  solo=false;
  showScreen('multiplayer');
  openRoomConfig('create');
});
for (const button of document.querySelectorAll('.menu-back:not(#leave-solo)')) {
  button.addEventListener('click',() => { if (!busy) showScreen('menu'); });
}
function openRoomConfig(mode) {
  showError();
  configMode = mode;
  $('room-config-title').textContent = mode === 'solo' ? 'Настройки обзора' : 'Настройки комнаты';
  $('room-limit-field').hidden = mode === 'solo';
  $('room-limit').value = String(mode === 'room' ? roomLimit : newRoomLimit);
  $('vision-radius').value = String(mode === 'solo' ? soloVision : mode === 'room' ? roomVision : newRoomVision);
  roomConfig.showModal();
}
$('customize').addEventListener('click',() => openRoomConfig('create'));
$('room-settings').addEventListener('click',() => openRoomConfig('room'));
$('settings').addEventListener('click',() => openRoomConfig('solo'));
$('solo-vision').addEventListener('click',() => openRoomConfig('solo'));
$('cancel-config').addEventListener('click',() => roomConfig.close());
$('room-config-form').addEventListener('submit',event => {
  event.preventDefault();
  const limit = Number($('room-limit').value);
  const visionRadius = Number($('vision-radius').value);
  if (configMode === 'room') {
    action('/room-settings',{limit,visionRadius});
    return;
  }
  if (configMode === 'solo') {
    soloVision = visionRadius;
    room.setVision(visionRadius);
    try { localStorage.setItem('orbita.soloVision',String(visionRadius)); } catch {}
  } else {
    newRoomLimit = limit;
    newRoomVision = visionRadius;
  }
  roomConfig.close();
});
$('leave').addEventListener('click',() => action('/leave',{}));
$('start').addEventListener('click',() => action('/start',{round}));
$('reveal').addEventListener('click',() => {
  if (!myRole || mySeat === null) return;
  const impostor = myRole === 'impostor';
  roleCard.classList.toggle('impostor',impostor);
  $('role-title').textContent = impostor ? 'Предатель' : 'Член экипажа';
  $('role-detail').textContent = impostor ? 'Вы единственный предатель на борту. Сохраните роль в тайне.' : 'Наблюдайте за перемещениями остальных.';
  const ctx = $('role-avatar').getContext('2d');
  ctx.clearRect(0,0,20,22); crew(ctx,0,2,mySeat);
  roleCard.showModal();
});
$('hide-role').addEventListener('click',() => roleCard.close());
roleCard.addEventListener('close',() => (laptopPanel.hidden ? $('room') : $('reveal')).focus({preventScroll:true}));
$('nick').addEventListener('input',() => showError());
$('help').addEventListener('click',() => guide.showModal());
for (const button of guide.querySelectorAll('.close')) button.addEventListener('click',() => guide.close());
guide.addEventListener('click',event => {
  if (event.target !== guide) return;
  const { left, right, top, bottom } = guide.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) guide.close();
});
window.addEventListener('pagehide',() => events.close());
window.addEventListener('pageshow',event => { if(event.persisted) location.reload(); });
render();
