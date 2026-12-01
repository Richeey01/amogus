import { crew, pixelWords, starNoise } from './art.js';
import { startRoom } from './room.js';

const $ = id => document.getElementById(id);
const guide = $('guide');
const roleCard = $('role-card');
const room = startRoom($('room'), () => guide.open || roleCard.open, sendMovement, sendAction);
pixelWords();
const parade = $('parade').getContext('2d');
for (const [seat,x,y] of [[3,72,8],[2,49,4],[1,26,9],[0,3,5]]) crew(parade,x,y,seat,{flip:seat===3,team:seat<2?'RED':'BLU'});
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
let phase = 'lobby', round = 0, myTeam = null, sequence = 0;
let scores = {RED:0,BLU:0}, stateWinner = null;
let roundEnded = false;
function clearRole() {
  myTeam = null;
  if (roleCard.open) roleCard.close();
  $('role-title').textContent = '';
  $('role-detail').textContent = '';
}
function sendMovement(dx,dy) {
  if (!session || mySeat === null) return;
  fetch('/move',{
    method:'POST', headers:{'Content-Type':'application/json','X-Lobby-Session':session},
    body:JSON.stringify({round,dx,dy,sequence:++sequence})
  }).catch(() => {}); // The input lease expires on the server if a stop packet is lost.
}
function sendAction(path) { if (session && mySeat !== null) action(path,{round}); }
function showError(message = '') {
  $('error').textContent = message;
  $('error').hidden = !message;
}
function render() {
  const joined = mySeat !== null;
  const count = seats.filter(nick => nick !== null).length;
  const playing = phase === 'match' || phase === 'ended';
  $('lobby-heading').hidden = playing;
  $('ship-heading').hidden = !playing;
  $('map-name').textContent = playing ? '2FORT · CTF' : 'Стыковочный отсек';
  $('camera').textContent = playing ? '2FORT_CTF' : 'CAM_01';
  $('ship-heading').textContent = playing ? '2FORT · RED VS BLU' : 'КАРТА КОРАБЛЯ';
  $('phase-note').textContent = phase === 'ended' ? stateWinner + ' побеждает! Разведданные доставлены трижды.' : playing ? 'Похитите вражескую разведданную, верните её на свою базу. Свой флаг должен быть дома.'
    : roundEnded ? 'Игрок вышел. Соберите четверых, чтобы начать новый матч.' : 'Соберите экипаж перед вылетом.';
  $('scoreboard').hidden = !playing;
  $('scoreboard').innerHTML = '<b class="red-score">RED ' + scores.RED + '</b><span>:</span><b class="blu-score">' + scores.BLU + ' BLU</b>';
  $('start').hidden = phase !== 'lobby';
  $('restart').hidden = phase !== 'ended';
  $('restart').disabled = busy || count !== 4;
  $('start').disabled = busy || !session || count !== 4;
  $('start').textContent = count === 4 ? 'Начать матч' : 'Ждём экипаж · ' + count + ' / 4';
  $('reveal').hidden = !playing;
  $('reveal').disabled = !myTeam;
  $('reveal').textContent = myTeam ? 'Команда ' + myTeam : 'Моя команда';
  $('count').textContent = count + ' / 4';
  $('join-form').hidden = joined;
  $('joined').hidden = !joined;
  $('login-title').textContent = joined ? 'Вы в экипаже' : 'Вход в лобби';
  $('join').disabled = !session || busy || count === 4;
  $('join').lastChild.textContent = count === 4 ? 'Лобби заполнено' : 'Войти в лобби';
  $('leave').disabled = busy;
  $('my-nick').textContent = seats[mySeat] ?? '';
  const list = [];
  for (const [index,nick] of seats.entries()) {
    const row = document.createElement('li');
    row.className = 'seat' + (nick ? ' filled' : '') + (index === mySeat ? ' own' : '');
    const avatar = document.createElement('canvas');
    avatar.width = 20; avatar.height = 22; avatar.setAttribute('aria-hidden','true');
    crew(avatar.getContext('2d'),0,1,index,{vacant: !nick,team:playing?(index<2?'RED':'BLU'):undefined});
    const label = document.createElement('span');
    label.textContent = nick || 'Свободное место';
    const number = document.createElement('small');
    number.textContent = playing ? (index < 2 ? 'RED' : 'BLU') : index === mySeat ? 'Вы' : '0' + (index + 1);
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
  mySeat = null; busy = false; room.setSeat(null);
  connection(true,'Сервер онлайн'); render();
});
events.addEventListener('roster',event => { seats = JSON.parse(event.data); render(); });
events.addEventListener('world',event => {
  const state = JSON.parse(event.data);
  const oldScore = scores.RED + ':' + scores.BLU, oldWinner = stateWinner;
  scores = state.scores || {RED:0,BLU:0}; stateWinner = state.winner || null;
  const changed = round !== state.round || phase !== state.phase;
  if (changed) {
    roundEnded = phase === 'match' && state.phase === 'lobby';
    phase = state.phase; round = state.round;
    if (phase === 'lobby') clearRole();
  }
  room.setWorld(state);
  if (changed || oldScore !== scores.RED + ':' + scores.BLU || oldWinner !== stateWinner) render();
});
events.addEventListener('team',event => {
  const data = JSON.parse(event.data);
  if (phase === 'match' && data.round === round) { myTeam = data.team; render(); }
});
events.onerror = () => {
  if (mySeat !== null) showError('Связь потеряна. После подключения войдите в лобби снова.');
  session = null; mySeat = null; busy = false; seats = [null,null,null,null];
  phase = 'lobby'; round = 0; roundEnded = false; clearRole(); room.setSeat(null);
  room.setWorld({phase,round,players:[]});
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
    if (path === '/join') mySeat = result.seat;
    if (path === '/leave') { mySeat = null; clearRole(); }
    room.setSeat(mySeat);
    if (mySeat !== null) $('room').focus({preventScroll:true});
  } catch {
    if (session === token) showError('Сервер не ответил. Проверьте соединение и повторите попытку.');
  } finally {
    if (session === token) { busy = false; render(); }
  }
}
$('join-form').addEventListener('submit',event => { event.preventDefault(); action('/join',{nick:$('nick').value}); });
$('leave').addEventListener('click',() => action('/leave',{}));
$('start').addEventListener('click',() => action('/start',{round}));
$('restart').addEventListener('click',() => action('/restart',{round}));
$('reveal').addEventListener('click',() => {
  if (!myTeam || mySeat === null) return;
  roleCard.classList.remove('impostor');
  $('role-title').textContent = myTeam === 'RED' ? 'RED TEAM' : 'BLU TEAM';
  $('role-detail').textContent = myTeam === 'RED' ? 'Похитьте разведданную BLU и доставьте её в штаб RED. Свой флаг должен быть на базе.' : 'Похитьте разведданную RED и доставьте её в штаб BLU. Свой флаг должен быть на базе.';
  const ctx = $('role-avatar').getContext('2d');
  ctx.clearRect(0,0,20,22); crew(ctx,0,1,mySeat,{team:myTeam});
  roleCard.showModal();
});
$('interact').addEventListener('click',() => sendAction('/interact'));
$('attack').addEventListener('click',() => sendAction('/attack'));
$('hide-role').addEventListener('click',() => roleCard.close());
roleCard.addEventListener('close',() => $('room').focus({preventScroll:true}));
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
