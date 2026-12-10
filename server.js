import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { move, spawnPoint } from './shared/map.js';
import { defaultVision, visionRadii, withinVision } from './shared/vision.js';
import { cosmetics } from './shared/cosmetics.js';

const spriteDirectory = new URL('./спрайты/', import.meta.url);
const commands = new Set(['join','create-room','room-settings','customization','leave','start','move']);
const cosmeticIds = new Set(cosmetics.map(item => item.id));
const maxPlayers = 4;
const validLimit = limit => Number.isInteger(limit) && limit >= 2 && limit <= maxPlayers;

export function createLobbyServer(handlePage) {
  const clients = new Set();
  const makeRoom = (code,limit = maxPlayers,visionRadius = defaultVision) =>
    ({code,limit,visionRadius,host:null,seats:Array(maxPlayers).fill(null),round:0,phase:'lobby'});
  const defaultRoom = makeRoom('');
  const rooms = new Map();
  const memberships = new Map();
  function send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }
  const sendEvent = (socket, type, payload) => send(socket, {type,payload});
  const roster = room => room.seats.map(player => player ? {nick:player.nick,cosmetic:player.cosmetic} : null);
  const world = room => ({
    phase:room.phase, round:room.round, limit:room.limit, visionRadius:room.visionRadius,
    hostSeat:room.host ? room.seats.findIndex(player => player?.token === room.host) : null,
    players: room.seats.flatMap((player,seat) => player ? [{
      seat, nick:player.nick, cosmetic:player.cosmetic, x:Math.round(player.x*10)/10, y:Math.round(player.y*10)/10,
      faceLeft:player.faceLeft, moving:player.moving
    }] : [])
  });
  function broadcast(room,event,data) {
    for (const token of clients) {
      const memberRoom = memberships.get(token);
      if (memberRoom === room || (!memberRoom && room === defaultRoom)) sendEvent(token,event,data);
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
      sendEvent(player.token,'world',{...snapshot,players});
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
  function handleCommand(token, path, data, reply) {
    if (path === '/leave') {
      release(token);
      sendEvent(token,'roster',roster(defaultRoom));
      sendEvent(token,'world',world(defaultRoom));
      return reply(200,{});
    }
    const currentRoom = memberships.get(token);
    if (path === '/customization') {
      if (!currentRoom) return reply(403,{error:'Сначала войдите в лобби.'});
      if (!cosmeticIds.has(data?.cosmetic)) return reply(400,{error:'Выберите доступный образ.'});
      const player = currentRoom.seats.find(player => player?.token === token);
      player.cosmetic = data.cosmetic;
      broadcast(currentRoom,'roster',roster(currentRoom));
      sendWorld(currentRoom);
      return reply(200,{});
    }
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
          sendEvent(player.token,'role',{round:currentRoom.round,role:player.role});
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
    seats[seat] = { token, nick, cosmetic:cosmeticIds.has(data?.cosmetic) ? data.cosmetic : 'red-shirt' };
    memberships.set(token,room);
    resetPlayer(room,seats[seat],seat);
    broadcast(room,'roster',roster(room));
    sendWorld(room);
    return reply(200, room.code ? {seat,code:room.code} : {seat});
  }

  const wss = new WebSocketServer({noServer:true,maxPayload:4096});
  wss.on('connection', socket => {
    clients.add(socket);
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    socket.on('error', () => socket.terminate());
    socket.once('close', () => {
      clients.delete(socket);
      release(socket);
    });
    socket.on('message', (raw, binary) => {
      let message;
      try { if (!binary) message = JSON.parse(raw.toString()); } catch {}
      const {id, type, payload} = message ?? {};
      const reply = (status, data) => send(socket, {type:'result',id:id ?? null,status,payload:data});
      if (typeof id !== 'string' || id.length < 1 || id.length > 64 || !commands.has(type)
        || (payload !== undefined && (!payload || typeof payload !== 'object' || Array.isArray(payload)))) {
        return reply(400,{error:'Неизвестная команда или неверный формат.'});
      }
      handleCommand(socket, '/' + type, payload ?? {}, reply);
    });
    sendEvent(socket,'roster',roster(defaultRoom));
    sendEvent(socket,'world',world(defaultRoom));
  });
  const heartbeat = setInterval(() => {
    for (const socket of clients) {
      if (!socket.alive) { socket.terminate(); continue; }
      socket.alive = false;
      if (socket.readyState === WebSocket.OPEN) socket.ping();
    }
  },15000);
  heartbeat.unref();

  const server = createServer(async (request, response) => {
    const path = (request.url ?? '/').split('?')[0];
    const sprite = /^\/sprites\/([a-z-]+-(?:body|run)\.png)$/.exec(path);
    if (sprite && (request.method === 'GET' || request.method === 'HEAD')) {
      try {
        const file = await readFile(new URL(sprite[1], spriteDirectory));
        response.writeHead(200, {'Content-Type':'image/png','Cache-Control':'no-cache'});
        response.end(request.method === 'HEAD' ? undefined : file);
      } catch { response.writeHead(404).end(); }
      return;
    }
    if (!handlePage) { response.writeHead(404).end(); return; }
    await handlePage(request,response);
  });
  server.on('upgrade', (request, socket, head) => {
    if (request.url?.split('?')[0] !== '/ws') {
      if (!handlePage) socket.destroy();
      return;
    }
    const origin = request.headers.origin;
    if (origin !== undefined && origin !== 'http://' + request.headers.host && origin !== 'https://' + request.headers.host) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    wss.handleUpgrade(request,socket,head,ws => wss.emit('connection',ws,request));
  });
  server.once('close', () => {
    clearInterval(clock);
    clearInterval(heartbeat);
    wss.close();
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dev = process.argv.includes('--dev');
  process.env.NODE_ENV ??= dev ? 'development' : 'production';
  const {default: next} = await import('next');
  const port = Number(process.env.PORT || 3000);
  const hostname = process.env.HOST || '127.0.0.1';
  const app = next({dev,hostname,port});
  await app.prepare();
  const server = createLobbyServer(app.getRequestHandler());
  server.listen(port,hostname, () => console.log('Орбита 4: http://' + hostname + ':' + server.address().port));
}
