import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { readFile } from 'node:fs/promises';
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
  return {tabs,post,url};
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

test('a sole crewmate can explore the ship and free the lobby on exit', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const [visitor,solo] = tabs;
  await post(visitor,'/join','Спутник');
  await post(solo,'/join','Комета');
  const start = {round:0,mode:'solo'};
  assert.equal((await post(solo,'/start',start)).status,409);
  await post(visitor,'/leave');
  assert.equal((await post(solo,'/start',start)).status,200);
  await until(() => solo.world?.phase === 'match' && solo.roles.length === 1);
  const {round,players} = solo.world;
  assert.deepEqual(solo.roles,[{round,role:'crew'}]);
  assert.equal(players.length,1);
  assert.equal((await post(visitor,'/join','Спутник')).status,409);
  await post(solo,'/move',{round,dx:1,dy:0,sequence:1});
  await until(() => solo.world.players[0].x > players[0].x);
  await post(solo,'/leave');
  await until(() => visitor.world.phase === 'lobby' && visitor.world.players.length === 0);
  assert.equal((await post(visitor,'/join','Спутник')).status,200);
});

test('room codes isolate lobbies and expire after the last member leaves', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const [host,guest,other,third,fourth] = tabs;
  const a = await (await post(host,'/create-room',{nick:'Комета'})).json();
  const b = await (await post(other,'/create-room',{nick:'Комета'})).json();
  assert.match(a.code,/^[A-Z0-9]{6}$/);
  assert.notEqual(a.code,b.code);
  assert.deepEqual(await (await post(guest,'/join',{nick:'Луна',code:a.code.toLowerCase()})).json(),{seat:1,code:a.code});
  await post(third,'/join',{nick:'Марс',code:a.code});
  await post(fourth,'/join',{nick:'Венера',code:a.code});
  await expectSeats([host,guest,third,fourth],['Комета','Луна','Марс','Венера']);
  await expectSeats([other],['Комета',null,null,null]);
  assert.equal((await post(host,'/start',{round:0})).status,200);
  await until(() => [host,guest,third,fourth].every(tab => tab.roles.length === 1));
  assert.equal(other.world.phase,'lobby');
  assert.deepEqual(other.roles,[]);
  for (const member of [host,guest,third,fourth]) await post(member,'/leave');
  assert.equal((await post(guest,'/join',{nick:'Луна',code:a.code})).status,404);
});

test('simultaneous joins compete for a single remaining seat', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const [host,firstGuest,secondGuest,...candidates] = tabs;
  const {code} = await (await post(host,'/create-room',{nick:'Комета',limit:4})).json();
  assert.equal((await post(firstGuest,'/join',{nick:'Луна',code})).status,200);
  assert.equal((await post(secondGuest,'/join',{nick:'Марс',code})).status,200);
  await expectSeats([host,firstGuest,secondGuest],['Комета','Луна','Марс',null]);

  const names = ['Венера','Земля'];
  const responses = await Promise.all(candidates.map((tab,index) =>
    post(tab,'/join',{nick:names[index],code})
  ));
  assert.deepEqual(responses.map(response => response.status).sort(),[200,409]);
  const winner = responses.findIndex(response => response.status === 200);
  assert.deepEqual(await responses[winner].json(),{seat:3,code});
  assert.match((await responses[1-winner].json()).error,/Лобби заполнено/);
  await expectSeats([host,firstGuest,secondGuest,candidates[winner]],['Комета','Луна','Марс',names[winner]]);
});

test('room owner can change the player limit before starting a match', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const [host,guest,visitor] = tabs;
  const {code} = await (await post(host,'/create-room',{nick:'Комета',limit:2})).json();
  await post(guest,'/join',{nick:'Луна',code});
  assert.equal((await post(visitor,'/join',{nick:'Марс',code})).status,409);
  assert.equal((await post(guest,'/room-settings',{limit:3})).status,403);
  assert.equal((await post(host,'/room-settings',{limit:3})).status,200);
  await until(() => guest.world.limit === 3);
  assert.equal((await post(host,'/start',{round:0})).status,409);
  assert.equal((await post(visitor,'/join',{nick:'Марс',code})).status,200);
  assert.equal((await post(host,'/room-settings',{limit:2})).status,409);
  assert.equal((await post(host,'/start',{round:0})).status,200);
  await until(() => [host,guest,visitor].every(tab => tab.roles.length === 1));
  assert.equal((await post(host,'/room-settings',{limit:4})).status,409);
});

test('room vision is shared and match snapshots omit players beyond it', {timeout:10000}, async t => {
  const {tabs,post} = await setup(t);
  const [host,near,far] = tabs;
  assert.equal((await post(host,'/create-room',{nick:'Комета',visionRadius:500})).status,400);
  const {code} = await (await post(host,'/create-room',{nick:'Комета',limit:3,visionRadius:125})).json();
  await post(near,'/join',{nick:'Луна',code});
  await post(far,'/join',{nick:'Марс',code});
  await until(() => far.world?.visionRadius === 125);
  assert.equal((await post(near,'/room-settings',{visionRadius:65})).status,403);
  assert.equal((await post(host,'/room-settings',{visionRadius:65})).status,200);
  await until(() => far.world.visionRadius === 65);
  assert.equal((await post(host,'/start',{round:0})).status,200);
  await until(() => [host,near,far].every(tab => tab.world?.phase === 'match'));
  assert.deepEqual(host.world.players.map(p => p.seat),[0,1]);
  assert.deepEqual(near.world.players.map(p => p.seat),[0,1]);
  assert.deepEqual(far.world.players.map(p => p.seat),[2]);
  assert.equal((await post(host,'/room-settings',{visionRadius:125})).status,409);
});

test('the imported map connects the west spawn to midfield and stops movement at obstacles', () => {
  const player = spawnPoint('match',0);
  function walk(dx,dy,steps) { for (let i=0;i<steps;i++) move('match',player,dx,dy,1/95); }
  walk(1,0,40); walk(0,-1,131);
  assert.deepEqual([player.x,player.y],[120,229]); // West yard
  walk(1,0,44); walk(0,-1,24); walk(1,0,40); walk(0,-1,110); walk(1,0,116);
  assert.deepEqual([player.x,player.y],[320,95]); // Midfield
  walk(0,-1,150);
  assert.deepEqual([player.x,player.y],[320,84]); // Table
});

test('the server serves the original Aktan animation sheets', {timeout:10000}, async t => {
  const {url} = await setup(t);
  for (const name of ['red-shirt','gray-helmet','hard-hat','gas-mask']) {
    const file = name + '-run.png';
    const response = await fetch(url + '/sprites/' + file);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),'image/png');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(new URL('../спрайты/' + file,import.meta.url)));
  }
});
