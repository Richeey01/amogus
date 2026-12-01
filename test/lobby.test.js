import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createLobbyServer } from '../server.js';
import { move, spawnPoint } from '../public/map.js';

// Each stream represents a separate browser tab.
function openTab(url) {
  return new Promise((resolve,reject) => {
    const request = get(url + '/events', response => {
      const tab = { token:null, seats:null, roles:[], world:null, close:() => response.destroy() };
      let buffer = '';
      response.setEncoding('utf8');
      response.on('data', chunk => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const packet = buffer.slice(0,end);
          buffer = buffer.slice(end + 2);
          if (packet.startsWith(':')) continue;
          const [event,data] = packet.split('\n');
          const value = JSON.parse(data.slice(6));
          if (event === 'event: session') tab.token = value;
          if (event === 'event: world') tab.world = value;
          if (event === 'event: role') tab.roles.push(value);
          if (event === 'event: roster') { tab.seats = value; resolve(tab); }
        }
      });
    });
    request.on('error', reject);
  });
}
async function expectSeats(tabs, expected) {
  for (let retry = 0; retry < 100; retry++) {
    if (tabs.every(tab => JSON.stringify(tab.seats) === JSON.stringify(expected))) return;
    await delay(10);
  }
  assert.deepEqual(tabs.map(tab => tab.seats),tabs.map(() => expected));
}
async function setup(t) {
  const server = createLobbyServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const tabs = [];
  t.after(async () => {
    for (const tab of tabs) tab.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  for (let i=0;i<5;i++) tabs.push(await openTab(url));
  const post = (tab,path,data) => fetch(url + path,{ method:'POST',headers:{'Content-Type':'application/json','X-Lobby-Session':tab.token},body:JSON.stringify(typeof data === 'string' ? {nick:data} : data) });
  return {tabs,post};
}
test('four unique seats stay in sync across joins, disconnections and leaves', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  assert.equal((await post(tabs[0],'/join','  ')).status,400);
  const names = ['Красный','Синий','Лайм','Сирень'];
  assert.equal((await post(tabs[0],'/join',names[0])).status,200);
  assert.equal((await post(tabs[1],'/join','красный')).status,409);
  for (let i=1;i<4;i++) assert.deepEqual(await (await post(tabs[i],'/join',names[i])).json(),{seat:i});
  await expectSeats(tabs,names);
  assert.equal((await post(tabs[4],'/join','Пятый')).status,409);
  const remaining = tabs.filter((_,i) => i !== 1);
  tabs[1].close();
  await expectSeats(remaining,['Красный',null,'Лайм','Сирень']);
  assert.deepEqual(await (await post(tabs[4],'/join','Пятый')).json(),{seat:1});
  await expectSeats(remaining,['Красный','Пятый','Лайм','Сирень']);
  assert.equal((await post(tabs[0],'/leave')).status,200);
  await expectSeats(remaining,[null,'Пятый','Лайм','Сирень']);
});

async function until(predicate) {
  for (let i=0;i<100;i++) {
    if (predicate()) return;
    await delay(15);
  }
  assert.ok(predicate(), 'expected event was not received by all tabs');
}
test('four players move together, receive individual roles, and reset on departure', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const members = tabs.slice(0,4);
  for (const [i,tab] of members.entries()) {
    await post(tab,'/join','Игрок '+i);
    if (i === 1) assert.equal((await post(tab,'/start',{round:0})).status,409);
  }
  assert.equal((await post(tabs[4],'/start',{round:0})).status,403);
  const starts = await Promise.all(members.slice(0,2).map(tab => post(tab,'/start',{round:0})));
  assert.deepEqual(starts.map(r => r.status).sort(),[200,409]);
  await until(() => members.every(tab => tab.roles.length === 1) && tabs.every(tab => tab.world?.phase === 'match'));
  const roles = members.map(tab => tab.roles[0].role).sort();
  assert.deepEqual(roles,['crew','crew','crew','impostor']);
  assert.deepEqual(tabs[4].roles,[]);
  for (const {world} of tabs) {
    assert.equal(world.players.length,4);
    for (const player of world.players) assert.deepEqual(Object.keys(player).sort(),['faceLeft','moving','nick','seat','x','y']);
  }
  const round = tabs[0].world.round;
  const origin = tabs[0].world.players[0].x;
  const moveRight = {round,dx:1,dy:0,sequence:1};
  assert.equal((await post(tabs[0],'/move',moveRight)).status,200);
  await until(() => tabs.every(tab => tab.world.players[0].x > origin+4));
  await post(tabs[0],'/move',{...moveRight,dx:0,sequence:2});
  await post(tabs[0],'/move',moveRight);
  await until(() => tabs.every(tab => !tab.world.players[0].moving));
  for (const tab of tabs) assert.deepEqual(tab.world.players,tabs[0].world.players);
  tabs[3].close();
  await until(() => tabs[0].world.phase === 'lobby' && tabs[0].world.players.length === 3);
  assert.equal((await post(tabs[0],'/move',{...moveRight,sequence:3})).status,409);
  await post(tabs[4],'/join','Замена');
  await post(tabs[4],'/start',{round:tabs[0].world.round});
  await until(() => tabs[4].roles.length === 1 && tabs[0].roles.length === 2);
  assert.notEqual(tabs[4].roles[0].round,round);
});

test('the three rooms are connected and a crewmate stops at the ship hull', () => {
  const player = spawnPoint('match',0);
  function walk(dx,dy,steps) { for (let i=0;i<steps;i++) move('match',player,dx,dy,1/70); }
  walk(1,0,31); walk(0,1,122);
  assert.deepEqual([player.x,player.y],[232,194]);
  walk(-1,0,150); assert.equal(player.x,82);
  walk(1,0,280); assert.equal(player.x,362);
  walk(1,0,200); assert.ok(player.x < 442);
});
