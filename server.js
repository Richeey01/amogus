import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomInt, randomUUID } from 'node:crypto';
import { move, spawnPoint } from './public/map.js';
import { defaultVision, visionRadii, withinVision } from './public/vision.js';

const publicDirectory = new URL('./public/', import.meta.url);
const spriteDirectory = new URL('./спрайты/', import.meta.url);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
const maxPlayers = 4;
const validLimit = limit => Number.isInteger(limit) && limit >= 2 && limit <= maxPlayers;

export function createLobbyServer() {
  const clients = new Map();
  const makeRoom = (code,limit = maxPlayers,visionRadius = defaultVision) =>
    ({code,limit,visionRadius,host:null,seats:Array(maxPlayers).fill(null),round:0,phase:'lobby'});
  const defaultRoom = makeRoom('');
  const rooms = new Map();
  const memberships = new Map();
  const sendEvent = (stream, event, data) => stream.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  const roster = room => room.seats.map(player => player ? player.nick : null);
  const world = room => ({
    phase:room.phase, round:room.round, limit:room.limit, visionRadius:room.visionRadius,
    hostSeat:room.host ? room.seats.findIndex(player => player?.token === room.host) : null,
    players: room.seats.flatMap((player,seat) => player ? [{
      seat, nick:player.nick, x:Math.round(player.x*10)/10, y:Math.round(player.y*10)/10,
      faceLeft:player.faceLeft, moving:player.moving
    }] : [])
  });
  function broadcast(room,event,data) {
    for (const [token,stream] of clients) {
      const memberRoom = memberships.get(token);
      if (memberRoom === room || (!memberRoom && room === defaultRoom)) sendEvent(stream,event,data);
    }
  }
  function sendWorld(room) {
    const snapshot = world(room);
    if (room.phase !== 'match' || !room.code) {
      broadcast(room,'world',snapshot);
      return;
    }
    // Each connection sees only players within its character's radius.
    for (const [seat,player] of room.seats.entries()) {
      if (!player) continue;
      const observer = snapshot.players.find(actor => actor.seat === seat);
      const players = snapshot.players.filter(actor => withinVision(observer,actor,room.visionRadius));
      sendEvent(clients.get(player.token),'world',{...snapshot,players});
    }
  }
  function resetPlayer(room,player,seat) {
    Object.assign(player,spawnPoint(room.phase,seat),{ role:null,dx:0,dy:0,faceLeft:false,moving:false,lastInput:0,sequence:-1 });
  }
  function changePhase(room,next) {
    room.phase = next;
    room.round++;
    room.seats.forEach((player,seat) => { if (player) resetPlayer(room,player,seat); });
  }
  let previousTick = performance.now();
  const clock = setInterval(() => {
    const now = performance.now();
    const seconds = Math.min((now-previousTick)/1000,0.06);
    previousTick = now;
    for (const room of [defaultRoom,...rooms.values()]) {
      let changed = false;
      for (const player of room.seats) {
        if (!player) continue;
        const {x,y,faceLeft,moving} = player;
        if (now - player.lastInput > 800) { player.dx=0; player.dy=0; }
        move(room.phase,player,player.dx,player.dy,seconds);
        player.moving = player.x !== x || player.y !== y;
        changed ||= player.moving || moving || faceLeft !== player.faceLeft;
      }
      if (changed) sendWorld(room);
    }
  },50);
  clock.unref();
  function release(token) {
    const room = memberships.get(token);
    if (!room) return;
    const seat = room.seats.findIndex(player => player?.token === token);
    room.seats[seat] = null;
    if (room.host === token) room.host = room.seats.find(Boolean)?.token ?? null;
    memberships.delete(token);
    if (room.phase === 'match') changePhase(room,'lobby');
    if (room.code && room.seats.every(seat => seat === null)) rooms.delete(room.code);
    broadcast(room,'roster',roster(room));
    sendWorld(room);
  }
  const server = createServer(async (request, response) => {
    const path = (request.url ?? '/').split('?')[0];
    if (request.method === 'GET' && path === '/events') {
      const token = randomUUID();
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      clients.set(token, response);
      sendEvent(response, 'session', token);
      sendEvent(response, 'roster', roster(defaultRoom));
      sendEvent(response, 'world', world(defaultRoom));
      const heartbeat = setInterval(() => response.write(': ping\n\n'), 15000);
      response.on('close', () => {
        clearInterval(heartbeat);
        clients.delete(token);
        release(token);
      });
      return;
    }
    if (request.method === 'POST' && ['/join','/create-room','/room-settings','/leave','/start','/move'].includes(path)) {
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
      const currentRoom = memberships.get(token);
      if (path === '/room-settings') {
        if (currentRoom?.host !== token) return reply(403,{error:'Настройки доступны владельцу комнаты.'});
        if (currentRoom.phase !== 'lobby') return reply(409,{error:'Настройки доступны до начала матча.'});
        const limit = data?.limit ?? currentRoom.limit;
        const visionRadius = data?.visionRadius ?? currentRoom.visionRadius;
        if (!validLimit(limit)) return reply(400,{error:'Выберите лимит от 2 до 4 игроков.'});
        if (!visionRadii.includes(visionRadius)) return reply(400,{error:'Выберите допустимый радиус обзора.'});
        if (limit < currentRoom.seats.filter(Boolean).length) return reply(409,{error:'В комнате уже больше игроков, чем допускает этот лимит.'});
        currentRoom.limit = limit;
        currentRoom.visionRadius = visionRadius;
        sendWorld(currentRoom);
        return reply(200,{});
      }
      if (path === '/start' || path === '/move') {
        if (!currentRoom) return reply(403,{error:'Сначала войдите в лобби.'});
        const {seats, round, phase} = currentRoom;
        const ownSeat = seats.findIndex(player => player?.token === token);
        if (data?.round !== round) return reply(409,{error:'Состояние матча изменилось.'});
        if (path === '/start') {
          if (phase !== 'lobby') return reply(409,{error:'Матч уже начался.'});
          const solo = currentRoom === defaultRoom && data.mode === 'solo';
          const players = seats.filter(Boolean);
          if (solo && players.length !== 1) return reply(409,{error:'Для одиночной игры в лобби должен быть один участник.'});
          if (!solo && players.length !== currentRoom.limit) return reply(409,{error:'Дождитесь заполнения комнаты.'});
          changePhase(currentRoom,'match');
          sendWorld(currentRoom);
          const impostor = solo ? null : players[randomInt(players.length)];
          players.forEach(player => {
            player.role = player === impostor ? 'impostor' : 'crew';
            sendEvent(clients.get(player.token),'role',{round:currentRoom.round,role:player.role});
          });
          return reply(200,{});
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
      if (currentRoom) {
        const seat = currentRoom.seats.findIndex(player => player?.token === token);
        return reply(200,currentRoom.code ? {seat,code:currentRoom.code} : {seat});
      }
      let room = defaultRoom;
      if (path === '/create-room') {
        const limit = data.limit ?? maxPlayers;
        const visionRadius = data.visionRadius ?? defaultVision;
        if (!validLimit(limit)) return reply(400,{error:'Выберите лимит от 2 до 4 игроков.'});
        if (!visionRadii.includes(visionRadius)) return reply(400,{error:'Выберите допустимый радиус обзора.'});
        let code;
        do { code = randomInt(36**6).toString(36).padStart(6,'0').toUpperCase(); } while (rooms.has(code));
        room = makeRoom(code,limit,visionRadius);
        room.host = token;
        rooms.set(code,room);
      } else if (data?.code !== undefined) {
        const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : '';
        room = rooms.get(code);
        if (!room) return reply(404,{error:'Комната не найдена. Проверьте код.'});
      }
      const {seats} = room;
      if (room.phase === 'match') return reply(409,{error:'Игра уже идёт. Дождитесь возвращения в лобби.'});
      if (seats.some(player => player?.nick.toLowerCase() === nick.toLowerCase())) {
        return reply(409, { error: 'Этот позывной занят. Выберите другой.' });
      }
      const seat = seats.indexOf(null);
      if (seats.filter(Boolean).length >= room.limit) return reply(409, { error: 'Лобби заполнено. Дождитесь свободного места.' });
      seats[seat] = { token, nick };
      memberships.set(token,room);
      resetPlayer(room,seats[seat],seat);
      broadcast(room,'roster',roster(room));
      sendWorld(room);
      return reply(200, room.code ? {seat,code:room.code} : {seat});
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405).end();
      return;
    }
    const sprite = /^\/sprites\/([a-z-]+-(?:body|run)\.png)$/.exec(path);
    const name = sprite?.[1] ?? (path === '/' ? 'index.html' : path.slice(1));
    if (!/^[\w-]+\.(html|css|js|png)$/.test(name)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const file = await readFile(new URL(name, sprite ? spriteDirectory : publicDirectory));
      response.writeHead(200, { 'Content-Type': mime[extname(name)] + (name.endsWith('.png') ? '' : '; charset=utf-8'), 'Cache-Control':'no-cache' });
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
