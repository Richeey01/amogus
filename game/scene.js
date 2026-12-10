import * as Phaser from 'phaser';
import { backdrop, crate, fieldBackdrop } from './backdrops.js';
import { cargo, move, spawnPoint } from '../shared/map.js';
import { withinVision } from '../shared/vision.js';
import { cosmetics, cosmeticById } from '../shared/cosmetics.js';

export const laptops = {
  lobby: [{x:332,y:109,depth:130}],
  match: [{x:108,y:367,depth:372},{x:675,y:379,depth:384}],
};

const sheets = [
  {name:'red-shirt',width:12,height:20},{name:'gray-helmet',width:14,height:22},
  {name:'hard-hat',width:14,height:21},{name:'gas-mask',width:14,height:20},
  {name:'black-hat',width:14,height:20},{name:'brown-hat',width:17,height:22},
  {name:'glasses',width:12,height:20},{name:'gray-cap',width:16,height:21},
  {name:'spy',width:14,height:19},{name:'blue-shirt',width:12,height:20,source:'red-shirt'},
];
const sheetSizes = Object.fromEntries(sheets.map(item => [item.name,item]));
const keyDirections = {
  KeyW:'up', ArrowUp:'up', KeyS:'down', ArrowDown:'down',
  KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right',
};

export function mountGame(parent, bridge) {
  class OrbitScene extends Phaser.Scene {
    preload() {
      for (const {name,width,height,source=name} of sheets) {
        if (name !== 'blue-shirt') this.load.spritesheet(name,`/sprites/${source}-run.png`,{frameWidth:width,frameHeight:height});
      }
    }

    create() {
      this.game.canvas.tabIndex = 0;
      this.game.canvas.setAttribute('aria-label','Игровая карта. Управление WASD или стрелками.');
      this.game.canvas.focus({preventScroll:true});
      this.textures.addCanvas('orbit-lobby',backdrop());
      this.textures.addCanvas('orbit-match',fieldBackdrop());
      this.background = this.add.image(0,0,'orbit-lobby').setOrigin(0).setDepth(-1);
      this.boxes = cargo.map((box,index) => {
        const texture = this.textures.createCanvas('orbit-cargo-' + index,box.w+17,box.h+18);
        crate(texture.context,{...box,x:5,y:box.h+9});
        texture.refresh();
        return this.add.image(box.x-5,box.y-box.h-9,texture.key).setOrigin(0).setDepth(box.y);
      });
      this.terminals = Object.fromEntries(Object.entries(laptops).map(([phase,positions]) => [phase,positions.map(position => ({
        ...position, graphic:this.add.graphics().setDepth(position.depth),
      }))]));
      this.actors = new Map();
      this.pressed = new Set();
      this.practice = spawnPoint('match',0);
      Object.assign(this.practice,{seat:0,faceLeft:false,moving:false});
      this.players = [];
      this.lastDx = 0;
      this.lastDy = 0;
      this.lastSent = 0;
      this.nearLaptop = false;
      this.fogTexture = this.textures.createCanvas('orbit-fog',1,1);
      this.fog = this.add.image(0,0,'orbit-fog').setScrollFactor(0).setDepth(10000);
      this.fogKey = '';

      const keyDown = event => {
        if (!keyDirections[event.code] || bridge.current.paused || event.ctrlKey || event.altKey || event.metaKey
          || ['INPUT','TEXTAREA','SELECT','BUTTON'].includes(document.activeElement?.tagName)) return;
        event.preventDefault();
        this.pressed.add(event.code);
      };
      const keyUp = event => this.pressed.delete(event.code);
      const clear = () => { this.pressed.clear(); bridge.touch.clear(); };
      const visibility = () => { if (document.hidden) clear(); };
      window.addEventListener('keydown',keyDown);
      window.addEventListener('keyup',keyUp);
      window.addEventListener('blur',clear);
      document.addEventListener('visibilitychange',visibility);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN,() => {
        window.removeEventListener('keydown',keyDown);
        window.removeEventListener('keyup',keyUp);
        window.removeEventListener('blur',clear);
        document.removeEventListener('visibilitychange',visibility);
      });
    }

    syncSnapshot(world,time) {
      if (this.world === world) return;
      const sameMap = this.world?.round === world?.round && this.world?.phase === world?.phase;
      if (!sameMap) { this.pressed.clear(); bridge.touch.clear(); }
      const oldPlayers = sameMap ? this.players : [];
      this.players = (world?.players ?? []).map(player => {
        const old = oldPlayers.find(previous => previous.seat === player.seat && previous.nick === player.nick);
        const fromX = old?.displayX ?? player.x;
        const fromY = old?.displayY ?? player.y;
        return {...player,fromX,fromY,displayX:fromX,displayY:fromY};
      });
      this.world = world;
      this.snapshotAt = time;
    }

    readInput(time, model) {
      if (model.paused) { this.pressed.clear(); bridge.touch.clear(); }
      const directions = new Set([...this.pressed].map(key => keyDirections[key]));
      for (const direction of bridge.touch) directions.add(direction);
      const dx = +directions.has('right') - +directions.has('left');
      const dy = +directions.has('down') - +directions.has('up');
      const changed = dx !== this.lastDx || dy !== this.lastDy;
      if (!model.solo && model.seat !== null && (changed || ((dx || dy) && time-this.lastSent >= 300))) {
        model.sendMove(dx,dy);
        this.lastSent = time;
      }
      this.lastDx = dx;
      this.lastDy = dy;
    }

    drawTerminals(phase,near) {
      if (this.terminalPhase === phase && this.terminalNear === near) return;
      this.terminalPhase = phase;
      this.terminalNear = near;
      this.background.setTexture('orbit-' + phase);
      this.boxes.forEach(box => box.setVisible(phase === 'lobby'));
      for (const [key,terminals] of Object.entries(this.terminals)) {
        for (const {x,y,graphic} of terminals) {
          graphic.clear().setVisible(key === phase);
          if (key !== phase) continue;
          graphic.fillStyle(0x131927).fillRect(x-9,y-10,18,12);
          graphic.fillStyle(near ? 0x72cbd1 : 0x416a7c).fillRect(x-7,y-8,14,8);
          graphic.fillStyle(0xb9ede1).fillRect(x-5,y-6,8,1);
          graphic.fillStyle(0x96c9c8).fillRect(x-5,y-4,4,1);
          graphic.fillStyle(0x919fb2).fillRect(x-11,y+2,22,3);
          graphic.fillStyle(0x252d3f).fillRect(x-10,y+5,20,1);
        }
      }
    }

    drawActor(player,time,phase,ownSeat) {
      const selected = player.cosmetic || sheets[player.seat]?.name || 'red-shirt';
      const look = cosmeticById[selected] || cosmetics[0];
      const sheet = sheetSizes[look.sprite] || sheets[0];
      const scale = phase === 'match' ? 1 : 1.5;
      let actor = this.actors.get(player.seat);
      if (!actor) {
        const sprite = this.add.sprite(0,0,look.sprite).setOrigin(0.5,1);
        const shadow = this.add.ellipse(0,0,16,4,0x30343e,0.5);
        const details = this.add.graphics();
        const label = this.add.text(0,0,'',{fontFamily:'Segoe UI, sans-serif',fontSize:'8px',fontStyle:'bold',backgroundColor:'#161820dd',padding:{x:3}}).setOrigin(0.5,1);
        actor = {sprite,shadow,details,label,container:this.add.container(0,0,[shadow,sprite,details,label]),lookId:null};
        this.actors.set(player.seat,actor);
      }
      if (actor.lookId !== selected) {
        actor.lookId = selected;
        actor.sprite.setTexture(look.sprite).setTint(selected === 'blue-shirt' ? 0x69aaff : 0xffffff);
        this.drawLook(actor.details,look);
      }
      const column = player.moving ? Math.floor(time/90) % 8 : 0;
      actor.sprite.setFrame(column + (player.faceLeft ? 8 : 0)).setScale(scale);
      actor.shadow.setScale(scale);
      actor.label.setText(player.nick ?? '').setVisible(Boolean(player.nick))
        .setColor(player.seat === ownSeat ? '#ffdc64' : '#f1f3f2').setY(-Math.round(20*scale)-3);
      actor.container.setPosition(Math.round(player.displayX),Math.round(player.displayY)).setDepth(player.displayY).setVisible(true);
    }

    drawLook(graphics,look) {
      const colors = {scarf:0xf2b84b,armor:0x4c6c83,vest:0xf2a83b,suit:0x54b8a4,tie:0xcc4545,coat:0x714c39,overalls:0x527cb2,blue:0x438ce0,cape:0x713f9c};
      graphics.clear();
      graphics.fillStyle(colors[look.clothes] ?? 0xd7d8df,1);
      if (look.clothes === 'scarf') graphics.fillRect(-3,-12,6,2).fillRect(1,-10,2,4);
      else if (look.clothes === 'tie' || look.clothes === 'cape') {
        graphics.fillRect(-1,-12,2,6);
        if (look.clothes === 'cape') graphics.fillRect(-7,-11,3,8);
      } else graphics.fillRect(-3,-10,6,6);
      graphics.fillStyle(0xf4d77a,1);
      if (look.accessory === 'badge') graphics.fillRect(2,-9,2,2);
      if (look.accessory === 'pocket') graphics.fillRect(1,-7,2,2);
      if (look.accessory === 'wrench') graphics.fillRect(-8,-5,2,6).fillRect(-9,-5,4,1);
      if (look.accessory === 'tank' || look.accessory === 'backpack') graphics.fillStyle(0x718493,1).fillRect(-7,-10,3,7);
      if (look.accessory === 'antenna') graphics.fillRect(-1,-17,1,5).fillRect(-2,-18,3,1);
      if (look.accessory === 'monocle') graphics.lineStyle(1,0xf4d77a,1).strokeRect(3,-15,3,3);
      if (look.pet) {
        const color = {drone:0x69d4d0,bot:0xe0bd58,ghost:0xd5d8e6,cat:0xe6a271}[look.pet];
        graphics.fillStyle(color,1).fillCircle(10,-4,3).fillStyle(0x20232c,1).fillRect(9,-5,1,1).fillRect(11,-5,1,1);
        if (look.pet === 'cat') graphics.fillStyle(color,1).fillTriangle(7,-6,9,-6,8,-9).fillTriangle(11,-6,13,-6,12,-9);
        if (look.pet === 'drone') graphics.lineStyle(1,color,1).lineBetween(7,-4,4,-4).lineBetween(13,-4,16,-4);
      }
    }

    drawFog(phase,radius,camera) {
      this.fog.setVisible(phase === 'match');
      if (phase !== 'match') return;
      const {width,height,zoom} = camera;
      const key = `${width}:${height}:${zoom}:${radius}`;
      if (key === this.fogKey) return;
      this.fogKey = key;
      const texture = this.fogTexture;
      texture.setSize(width,height);
      const ctx = texture.context;
      const x = width/2, y = height/2, edge = radius*zoom;
      const gradient = ctx.createRadialGradient(x,y,edge*0.76,x,y,edge);
      gradient.addColorStop(0,'#090a0e00');
      gradient.addColorStop(1,'#090a0e');
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,width,height);
      texture.refresh();
      this.fog.setTexture('orbit-fog').setPosition(x,y).setScale(1/zoom);
    }

    update(time,delta) {
      const model = bridge.current;
      this.syncSnapshot(model.world,time);
      this.readInput(time,model);
      const phase = model.solo ? 'match' : this.world?.phase ?? 'lobby';
      const radius = model.solo ? model.soloVision : this.world?.visionRadius ?? model.soloVision;
      if (model.solo) {
        this.practice.cosmetic = model.cosmetic;
        const {x,y} = this.practice;
        move('match',this.practice,this.lastDx,this.lastDy,Math.min(delta/1000,0.045));
        this.practice.moving = x !== this.practice.x || y !== this.practice.y;
        this.practice.displayX = this.practice.x;
        this.practice.displayY = this.practice.y;
      }
      const progress = Math.min(1,(time-this.snapshotAt)/50);
      for (const p of this.players) {
        p.displayX = Phaser.Math.Linear(p.fromX,p.x,progress);
        p.displayY = Phaser.Math.Linear(p.fromY,p.y,progress);
      }
      const local = model.solo ? this.practice : this.players.find(player => player.seat === model.seat);
      const focus = local ?? spawnPoint(phase,model.seat ?? 0);
      const camera = this.cameras.main;
      camera.setZoom(Math.max(camera.width/340,camera.height/230));
      camera.centerOn(focus.displayX ?? focus.x,focus.displayY ?? focus.y);

      const near = Boolean(local && laptops[phase].some(({x,depth}) => Math.hypot(local.x-x,local.y-depth) <= 42));
      if (near !== this.nearLaptop) { this.nearLaptop = near; model.showInteraction(near); }
      this.drawTerminals(phase,near);
      this.actors.forEach(actor => actor.container.setVisible(false));
      for (const player of model.solo ? [this.practice] : this.players) {
        if (phase === 'match' && !withinVision(focus,player,radius)) continue;
        this.drawActor(player,time,phase,model.seat);
      }
      this.drawFog(phase,radius,camera);
    }
  }

  return new Phaser.Game({
    type:Phaser.CANVAS, parent, backgroundColor:'#090a0e', pixelArt:true,
    scale:{mode:Phaser.Scale.RESIZE,width:parent.clientWidth,height:parent.clientHeight},
    scene:OrbitScene,
  });
}
