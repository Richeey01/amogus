import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { move, spawnPoint, teamBases } from './public/map.js';

const publicDirectory = new URL('./public/', import.meta.url);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
const maxPlayers = 4;

export function createLobbyServer() {
  const clients = new Map();
  const seats = Array(maxPlayers).fill(null);
  let round = 0;
  let phase = 'lobby';
  let scores = { RED:0, BLU:0 };
  let winner = null;
  const resetFlags = () => Object.fromEntries(Object.entries(teamBases).map(([team,base]) =>
    [team,{team,x:base.x,y:base.y,home:true,carrier:null}]));
  let flags = resetFlags();
  const sendEvent = (stream, event, data) => stream.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  const roster = () => seats.map(player => player ? player.nick : null);
  const world = () => ({
    phase, round, scores, winner, flags, players: seats.flatMap((player,seat) => player ? [{
      seat, nick:player.nick, x:Math.round(player.x*10)/10, y:Math.round(player.y*10)/10,
      team:player.team, alive:player.alive, carryingFlag:player.carryingFlag,
      faceLeft:player.faceLeft, moving:player.moving
    }] : [])
  });
  function sendWorld() {
    const snapshot = world();
    for (const stream of clients.values()) sendEvent(stream,'world',snapshot);
  }
  function resetPlayer(player,seat) {
    Object.assign(player,spawnPoint(phase,seat),{ dx:0,dy:0,faceLeft:false,moving:false,lastInput:0,sequence:-1,alive:true,respawnAt:0,carryingFlag:null,nextAttack:0 });
  }
  function changePhase(next) {
    phase = next;
    round++;
    if(next==='lobby') { scores={RED:0,BLU:0}; winner=null; flags=resetFlags(); }
    seats.forEach((player,seat) => { if (player) resetPlayer(player,seat); });
  }
  let previousTick = performance.now();
  const clock = setInterval(() => {
    const now = performance.now();
    const seconds = Math.min((now-previousTick)/1000,0.06);
    previousTick = now;
    let changed = false;
    for (const player of seats) {
      if (!player) continue;
      const seat = seats.indexOf(player);
      if (!player.alive) {
        if (now >= player.respawnAt) {
          Object.assign(player,spawnPoint('match',seat),{alive:true,respawnAt:0,dx:0,dy:0,lastInput:0,moving:false});
          changed = true;
        }
        continue;
      }
      if (phase === 'ended') continue;
      const {x,y,faceLeft,moving} = player;
      if (now - player.lastInput > 800) { player.dx=0; player.dy=0; }
      move(phase,player,player.dx,player.dy,seconds);
      player.moving = player.x !== x || player.y !== y;
      changed ||= player.moving || moving || faceLeft !== player.faceLeft;
      const carried = Object.values(flags).find(flag => flag.carrier === seat);
      if (carried) { carried.x = player.x; carried.y = player.y - 17; }
    }
    if (changed) sendWorld();
  },50);
  clock.unref();
  const broadcast = () => {
    for (const stream of clients.values()) sendEvent(stream, 'roster', roster());
  };
  function release(token) {
    const seat = seats.findIndex(player => player?.token === token);
    if (seat === -1) return;
    seats[seat] = null;
    if (phase === 'match' || phase === 'ended') changePhase('lobby');
    broadcast();
    sendWorld();
  }
  const server = createServer(async (request, response) => {
    const path = (request.url ?? '/').split('?')[0];
    if (request.method === 'GET' && path === '/events') {
      const token = randomUUID();
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      clients.set(token, response);
      sendEvent(response, 'session', token);
      sendEvent(response, 'roster', roster());
      sendEvent(response, 'world', world());
      const heartbeat = setInterval(() => response.write(': ping\n\n'), 15000);
      response.on('close', () => {
        clearInterval(heartbeat);
        clients.delete(token);
        release(token);
      });
      return;
    }
    if (request.method === 'POST' && ['/join','/leave','/start','/move','/interact','/attack','/restart'].includes(path)) {
      const reply = (status, data) => response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
      const token = request.headers['x-lobby-session'];
      if (!clients.has(token)) return reply(401, { error: 'Соединение прервано. Подождите подключения.' });
      if (path === '/leave') {
        release(token);
        return reply(200, {});
      }
      let data;
      try {
        let body = '';
        request.setEncoding('utf8');
        for await (const chunk of request) {
          body += chunk;
          if (body.length > 1024) return reply(413, { error: 'Позывной слишком длинный.' });
        }
        data = JSON.parse(body || '{}');
      } catch {
        return reply(400, { error: 'Не удалось прочитать запрос.' });
      }
      if (!clients.has(token)) return reply(401, { error: 'Подключитесь ещё раз.' });
      const ownSeat = seats.findIndex(player => player?.token === token);
      if (path === '/start' || path === '/move' || path === '/interact' || path === '/attack' || path === '/restart') {
        if (ownSeat < 0) return reply(403,{error:'Сначала войдите в лобби.'});
        if (data?.round !== round) return reply(409,{error:'Состояние матча изменилось.'});
        if (path === '/start') {
          if (phase !== 'lobby' || seats.includes(null)) return reply(409,{error:'Для старта нужны четыре игрока в лобби.'});
          seats.forEach((player,seat) => { player.team = seat < 2 ? 'RED' : 'BLU'; });
          scores = {RED:0,BLU:0}; winner = null; flags = resetFlags();
          changePhase('match');
          sendWorld();
          seats.forEach((player,seat) => {
            sendEvent(clients.get(player.token),'team',{round,team:player.team});
          });
          return reply(200,{});
        }
        if (path === '/restart') {
          if (phase !== 'ended' || seats.includes(null)) return reply(409,{error:'Матч ещё не завершён.'});
          changePhase('lobby'); sendWorld(); return reply(200,{});
        }
        if (path === '/interact') {
          if (phase !== 'match' || winner) return reply(409,{error:'Матч не активен.'});
          const player = seats[ownSeat];
          if (!player.alive) return reply(409,{error:'Возрождение…'});
          const team = player.team, ownFlag = flags[team];
          const enemy = team === 'RED' ? 'BLU' : 'RED', enemyFlag = flags[enemy];
          const near = (a,b) => Math.hypot(a.x-b.x,a.y-b.y) <= 25;
          if (player.carryingFlag) {
            if (near(player,teamBases[team]) && ownFlag.home) {
              scores[team]++;
              Object.assign(enemyFlag,{x:teamBases[enemy].x,y:teamBases[enemy].y,home:true,carrier:null});
              player.carryingFlag = null;
              if (scores[team] >= 3) { winner = team; phase = 'ended'; }
              sendWorld(); return reply(200,{captured:true,winner});
            }
            return reply(409,{error:ownFlag.home?'Донесите флаг до своей базы.':'Верните свой флаг на базу, прежде чем захватывать.'});
          }
          if (!ownFlag.home && ownFlag.carrier === null && near(player,ownFlag)) {
            Object.assign(ownFlag,{x:teamBases[team].x,y:teamBases[team].y,home:true,carrier:null});
            sendWorld(); return reply(200,{returned:true});
          }
          if (enemyFlag.carrier === null && near(player,enemyFlag)) {
            enemyFlag.carrier = ownSeat; enemyFlag.home = false; player.carryingFlag = enemy;
            sendWorld(); return reply(200,{pickedUp:true});
          }
          return reply(409,{error:'Рядом нет вражеского флага или своего флага для возврата.'});
        }
        if (path === '/attack') {
          if (phase !== 'match' || winner) return reply(409,{error:'Матч не активен.'});
          const attacker = seats[ownSeat], now = performance.now();
          if (!attacker.alive) return reply(409,{error:'Возрождение…'});
          if (now < attacker.nextAttack) return reply(429,{error:'Подождите перед следующим ударом.'});
          attacker.nextAttack = now + 700;
          const target = seats.find(candidate => candidate && candidate.alive && candidate.team !== attacker.team && Math.hypot(candidate.x-attacker.x,candidate.y-attacker.y) <= 25);
          if (!target) return reply(200,{hit:false});
          if (target.carryingFlag) {
            const dropped = flags[target.carryingFlag];
            Object.assign(dropped,{x:target.x,y:target.y,home:false,carrier:null}); target.carryingFlag = null;
          }
          Object.assign(target,{alive:false,respawnAt:now+2500,dx:0,dy:0,moving:false});
          sendWorld(); return reply(200,{hit:true});
        }
        const { dx, dy, sequence } = data;
        if (![-1,0,1].includes(dx) || ![-1,0,1].includes(dy) || !Number.isSafeInteger(sequence) || sequence < 0) {
          return reply(400,{error:'Неизвестное направление движения.'});
        }
        const player = seats[ownSeat];
        if (sequence > player.sequence) Object.assign(player,{ dx,dy,sequence,lastInput:performance.now() });
        return reply(200,{});
      }
      const nick = typeof data?.nick === 'string' ? data.nick.trim().normalize('NFC') : '';
      if (!nick || [...nick].length > 16 || /[\p{C}\p{Zl}\p{Zp}]/u.test(nick)) {
        return reply(400, { error: 'Введите позывной длиной от 1 до 16 символов.' });
      }
      if (ownSeat !== -1) return reply(200, { seat: ownSeat });
      if (seats.some(player => player?.nick.toLowerCase() === nick.toLowerCase())) {
        return reply(409, { error: 'Этот позывной занят. Выберите другой.' });
      }
      const seat = seats.indexOf(null);
      if (seat === -1) return reply(409, { error: 'Лобби заполнено. Дождитесь свободного места.' });
      seats[seat] = { token, nick };
      resetPlayer(seats[seat],seat);
      broadcast();
      sendWorld();
      return reply(200, { seat });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405).end();
      return;
    }
    const name = path === '/' ? 'index.html' : path.slice(1);
    if (!/^[\w-]+\.(html|css|js|png)$/.test(name)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const file = await readFile(new URL(name, publicDirectory));
      response.writeHead(200, { 'Content-Type': mime[extname(name)] + (name.endsWith('.png') ? '' : '; charset=utf-8') });
      response.end(file);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.once('close', () => clearInterval(clock));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createLobbyServer();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Лобби запущено: http://localhost:' + server.address().port));
}
