'use client';

import { useEffect, useRef, useState } from 'react';
import { defaultVision, visionRadii } from '../shared/vision.js';
import { cosmetics } from '../shared/cosmetics.js';
import { useGameSocket } from './socket.js';

const emptySeats = [null,null,null,null];
const emptyWorld = {phase:'lobby',round:0,players:[],limit:4,hostSeat:null,visionRadius:defaultVision};
const directions = {left:['◀','Влево'],up:['▲','Вверх'],down:['▼','Вниз'],right:['▶','Вправо']};
const visionNames = ['Малый','Средний','Большой'];

function Art({id,mode,seat=0,cosmetic,vacant=false}) {
  const ref = useRef(null);
  useEffect(() => {
    let active = true;
    async function paint() {
      const {crew,spritesReady,starNoise} = await import('../game/art.js');
      await spritesReady;
      if (!active) return;
      const canvas = ref.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if (mode === 'mission') {
        starNoise(ctx,104,56,36,65);
        ctx.strokeStyle = '#747f99';
        ctx.beginPath(); ctx.ellipse(52,31,45,12,-0.32,0,Math.PI*2); ctx.stroke();
        ctx.save(); ctx.translate(32,4); ctx.scale(2,2); crew(ctx,0,0,1); ctx.restore();
        ctx.fillStyle = '#ffdc64'; ctx.fillRect(87,22,4,4);
      } else {
        crew(ctx,0,2,cosmetic ?? seat,{vacant});
      }
    }
    paint();
    return () => { active = false; };
  },[mode,seat,cosmetic,vacant]);
  return <canvas ref={ref} id={id} className={mode === 'mission' ? 'mission-art' : undefined}
    width={mode === 'mission' ? 104 : 20} height={mode === 'mission' ? 56 : 22} aria-hidden="true" />;
}

function Stars() {
  const ref = useRef(null);
  useEffect(() => {
    let active = true;
    let repaint;
    import('../game/art.js').then(({starNoise}) => {
      if (!active) return;
      repaint = () => {
        const canvas = ref.current;
        canvas.width = Math.ceil(innerWidth/1.45);
        canvas.height = Math.ceil(innerHeight/1.45);
        starNoise(canvas.getContext('2d'),canvas.width,canvas.height,108,canvas.width*canvas.height/1200);
      };
      window.addEventListener('resize',repaint);
      repaint();
    });
    return () => { active = false; if (repaint) window.removeEventListener('resize',repaint); };
  },[]);
  return <canvas id="stars" ref={ref} aria-hidden="true" />;
}

function Modal({id,label,onClose,children,className}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  },[]);
  return <dialog ref={ref} id={id} aria-labelledby={label} className={className} onCancel={event => {
    event.preventDefault();
    onClose();
  }}>{children}</dialog>;
}

function GameSurface({model,touch}) {
  const parent = useRef(null);
  const bridge = useRef({current:model,touch});
  const [failed,setFailed] = useState(false);
  bridge.current.current = model;
  useEffect(() => {
    let active = true;
    let game;
    import('../game/scene.js').then(({mountGame}) => {
      if (active) game = mountGame(parent.current,bridge.current);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; game?.destroy(true); touch.clear(); };
  },[touch]);
  return <div id="room" ref={parent}>{failed && <p role="alert">Не удалось загрузить игровую карту.</p>}</div>;
}

export default function Orbit() {
  const [screen,setScreen] = useState('splash');
  const [solo,setSolo] = useState(false);
  const [soloVision,setSoloVision] = useState(defaultVision);
  const [roomCode,setRoomCode] = useState('');
  const [nick,setNick] = useState('');
  const [cosmetic,setCosmetic] = useState('red-shirt');
  const [seat,setSeat] = useState(null);
  const [seats,setSeats] = useState(emptySeats);
  const [rolePacket,setRolePacket] = useState(null);
  const [world,setWorld] = useState(emptyWorld);
  const [draft,setDraft] = useState({limit:4,visionRadius:defaultVision});
  const [settings,setSettings] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [near,setNear] = useState(false);
  const [laptop,setLaptop] = useState(false);
  const [modal,setModal] = useState(null);
  const [fullscreen,setFullscreen] = useState({enabled:false,active:false});
  const latestWorld = useRef(emptyWorld);
  const busyRef = useRef(false);
  const sequence = useRef(0);
  const touch = useRef(new Set());

  function showScreen(next) {
    setLaptop(false);
    setNear(false);
    setModal(null);
    setError('');
    setScreen(next);
  }

  function receive({type,payload}) {
    if (type === 'roster') setSeats(payload);
    if (type === 'role') setRolePacket(payload);
    if (type !== 'world') return;
    if (latestWorld.current.phase === 'match' && payload.phase === 'lobby') {
      setRolePacket(null);
      setModal(previous => previous === 'role' ? null : previous);
      if (seat !== null) setError('Игрок вышел. Можно начать новый матч, когда заняты все места.');
    }
    latestWorld.current = payload;
    setWorld(payload);
  }

  const network = screen === 'multiplayer' || (screen === 'game' && !solo);
  const connection = useGameSocket(network,receive,() => {
    setSeat(null);
    setSeats(emptySeats);
    setRolePacket(null);
    latestWorld.current = emptyWorld;
    setWorld(emptyWorld);
    setSettings(null);
    if (screen === 'game' && !solo) {
      showScreen('multiplayer');
      setError('Связь потеряна. После подключения войдите в комнату снова.');
    }
  });
  const online = connection.status === 'online';
  const phase = solo ? 'match' : world.phase;
  const role = world.phase === 'match' && rolePacket?.round === world.round ? rolePacket.role : null;
  const count = seats.filter(Boolean).length;
  const limit = world.limit;
  const disabled = busy || !online;
  const canJoin = !disabled && /^[a-z0-9]{6}$/i.test(roomCode.trim());

  function enterFullscreen() {
    if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  }

  function focusMap() { document.querySelector('#room canvas')?.focus({preventScroll:true}); }
  function closeLaptop() { setLaptop(false); focusMap(); }

  useEffect(() => {
    const intro = setTimeout(() => setScreen(previous => previous === 'splash' ? 'menu' : previous),1600);
    function syncFullscreen() { setFullscreen({enabled:document.fullscreenEnabled,active:Boolean(document.fullscreenElement)}); }
    document.addEventListener('fullscreenchange',syncFullscreen);
    syncFullscreen();
    try {
      const savedCosmetic = localStorage.getItem('orbita.cosmetic');
      if (cosmetics.some(({id}) => id === savedCosmetic)) setCosmetic(savedCosmetic);
      const saved = Number(localStorage.getItem('orbita.soloVision'));
      if (visionRadii.includes(saved)) setSoloVision(saved);
    } catch {}
    return () => { clearTimeout(intro); document.removeEventListener('fullscreenchange',syncFullscreen); };
  },[]);

  useEffect(() => {
    document.body.classList.toggle('playing',screen === 'game');
    if (screen === 'multiplayer') document.getElementById('nick')?.focus({preventScroll:true});
    if (screen === 'menu') document.getElementById('solo')?.focus({preventScroll:true});
    return () => document.body.classList.remove('playing');
  },[screen]);

  useEffect(() => {
    if (laptop) document.getElementById('close-laptop')?.focus({preventScroll:true});
    const open = event => {
      if (event.code === 'KeyE' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey
        && screen === 'game' && near && !laptop && !modal && !settings) setLaptop(true);
    };
    document.addEventListener('keydown',open);
    return () => document.removeEventListener('keydown',open);
  },[screen,near,laptop,modal,settings]);

  async function action(type,payload) {
    if (busyRef.current || !online) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await connection.send(type,payload);
      if (type === 'join' || type === 'create-room') {
        setSeat(result.seat);
        setRoomCode(result.code ?? '');
        setSolo(false);
        showScreen('game');
      } else if (type === 'leave') {
        setSeat(null);
        setRoomCode('');
        setRolePacket(null);
        showScreen('multiplayer');
      } else if (type === 'room-settings') {
        setSettings(null);
      } else if (type === 'start') {
        closeLaptop();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function chooseCosmetic(id) {
    setCosmetic(id);
    try { localStorage.setItem('orbita.cosmetic',id); } catch {}
    if (seat !== null && !solo && online && screen === 'game') connection.send('customization',{cosmetic:id}).catch(err => setError(err.message));
  }

  function openSettings(mode) {
    setError('');
    const values = mode === 'room' ? {limit,visionRadius:world.visionRadius} : draft;
    setSettings({mode,...values,...(mode === 'solo' ? {visionRadius:soloVision} : {})});
  }

  function saveSettings(event) {
    event.preventDefault();
    const {mode,limit,visionRadius} = settings;
    if (mode === 'room') { action('room-settings',{limit,visionRadius}); return; }
    if (mode === 'solo') {
      setSoloVision(visionRadius);
      try { localStorage.setItem('orbita.soloVision',String(visionRadius)); } catch {}
    } else setDraft({limit,visionRadius});
    setSettings(null);
  }

  function submitJoin(event) {
    event.preventDefault();
    if (event.nativeEvent.submitter?.id === 'join') action('join',{nick,code:roomCode.trim(),cosmetic});
    else action('create-room',{nick,...draft,cosmetic});
  }

  const model = {
    solo,soloVision,cosmetic,seat,world,paused:Boolean(laptop || modal || settings),showInteraction:setNear,
    sendMove(dx,dy) {
      connection.send('move',{round:latestWorld.current.round,dx,dy,sequence:++sequence.current}).catch(() => {});
    },
  };
  const connectionText = {idle:'Одиночный режим доступен',connecting:'Подключение…',online:'Сервер онлайн',offline:'Нет связи'};
  const fullscreenLabel = fullscreen.active ? 'Выйти из полноэкранного режима' : 'На весь экран';
  let vacant = limit-count;
  const roster = seats.map((player,index) => !player && vacant-- <= 0 ? null : (
    <li key={index} className={`seat${player ? ' filled' : ''}${index === seat ? ' own' : ''}`}>
      <Art seat={index} cosmetic={player?.cosmetic} vacant={!player} /><span>{player?.nick || 'Свободное место'}</span><small>{index === seat ? 'Вы' : '0' + (index+1)}</small>
    </li>
  ));
  const lookPicker = <section className="look-picker" aria-label="Выбор образа"><strong>Образ персонажа</strong><div>{cosmetics.map(({id,label}) => <button key={id} type="button" className={cosmetic === id ? 'selected' : ''} aria-label={label} aria-pressed={cosmetic === id} onClick={() => chooseCosmetic(id)}><Art cosmetic={id} /><span>{label}</span></button>)}</div></section>;

  return <>
    <Stars />
    {screen === 'splash' && <div className="splash">
      <Art mode="mission" /><p className="mission-title">ОРБИТА <span>4</span></p>
      <button className="secondary" type="button" onClick={() => { enterFullscreen(); showScreen('menu'); }}>Пропустить заставку</button>
    </div>}
    {!['splash','closed'].includes(screen) && <header className="topbar"><div className="bar-inner">
      <div className="brand"><Art id="brand-crew" /><span>ОРБИТА 4</span></div>
      <div className="header-tools"><span className={`connection${online ? ' online' : ''}`} role="status"><i /><span>{connectionText[connection.status]}</span></span>
        {fullscreen.enabled && <button className="help" id="fullscreen" type="button" aria-pressed={fullscreen.active} aria-label={fullscreenLabel} title={fullscreenLabel}
          onClick={() => fullscreen.active ? document.exitFullscreen().catch(() => {}) : enterFullscreen()}><i className="fullscreen-icon" aria-hidden="true" /></button>}
        <button className="help" type="button" onClick={() => setModal('guide')}><b aria-hidden="true">?</b><span>Как играть</span></button>
      </div>
    </div></header>}

    {screen === 'menu' && <main className="menu-screen">
      <Art mode="mission" /><h1 className="mission-title">ОРБИТА <span>4</span></h1>
      {lookPicker}
      <nav className="menu-actions" aria-label="Главное меню">
        <button id="solo" className="primary" type="button" onClick={() => { enterFullscreen(); setSolo(true); showScreen('game'); }}>Одиночная игра</button>
        <button className="secondary" type="button" onClick={() => { enterFullscreen(); setSolo(false); showScreen('multiplayer'); }}>Мультиплеер</button>
        <button className="secondary" type="button" onClick={() => openSettings('solo')}>Настройки</button>
        <button className="secondary" type="button" onClick={() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); showScreen('closed'); }}>Выход</button>
      </nav>
    </main>}

    {screen === 'multiplayer' && <main className="menu-screen room-screen">
      <h1>Мультиплеер</h1>
      {lookPicker}
      <form className="panel room-form" onSubmit={submitJoin}>
        <label htmlFor="nick">Позывной</label>
        <input id="nick" placeholder="Ваш ник" autoComplete="nickname" maxLength={16} required value={nick}
          onChange={event => { setNick(event.target.value); setError(''); }} />
        <button className="primary" type="submit" disabled={disabled}>Создать комнату</button>
        <button className="secondary" type="button" onClick={() => openSettings('create')}>Настроить комнату</button>
        <div className="room-join">
          <label htmlFor="room-input">Код комнаты</label>
          <input id="room-input" placeholder="6 символов" maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={roomCode}
            onChange={event => { setRoomCode(event.target.value); setError(''); }} onKeyDown={event => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (canJoin) event.currentTarget.form.requestSubmit(document.getElementById('join'));
            }} />
          <button id="join" className="secondary" type="submit" disabled={!canJoin}>Присоединиться</button>
        </div>
        {error && !settings && <p className="error" role="alert">{error}</p>}
      </form>
      <button className="secondary menu-back" type="button" disabled={busy} onClick={() => showScreen('menu')}>В главное меню</button>
    </main>}

    {screen === 'closed' && <main className="menu-screen room-screen"><h1>Сеанс завершён</h1>
      <button className="secondary menu-back" type="button" onClick={() => showScreen('menu')}>В главное меню</button>
    </main>}

    {screen === 'game' && <main id="game">
      <GameSurface model={model} touch={touch.current} />
      <div className="touch-keys" aria-label="Управление движением">{Object.entries(directions).map(([key,[symbol,label]]) =>
        <button key={key} type="button" aria-label={label} onPointerDown={event => {
          event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); touch.current.add(key);
        }} onLostPointerCapture={() => touch.current.delete(key)}>{symbol}</button>)}</div>
      {near && !laptop && <button id="use-laptop" className="secondary" type="button" aria-controls="terminal" onClick={() => setLaptop(true)}><kbd>E</kbd> Открыть ноутбук</button>}
      {laptop && <div className="crew-hud"><aside className="panel terminal" id="terminal" aria-labelledby="terminal-title">
        <header className="laptop-header"><button id="close-laptop" type="button" aria-label="Закрыть панель экипажа" onClick={closeLaptop}>×</button><h2 id="terminal-title">Панель экипажа</h2></header>
        {solo ? <section className="login">
          <p className="room-code">Одиночная игра</p><p className="solo-count">Игроков <output>1 / 1</output></p>
          {lookPicker}
          <button id="solo-vision" className="secondary" type="button" onClick={() => openSettings('solo')}>Настроить обзор</button>
          <button className="secondary" type="button" onClick={() => { setSolo(false); showScreen('multiplayer'); openSettings('create'); }}>Настроить сетевую комнату</button>
        </section> : <>
          <section className="login">
            <p className="room-code">Код комнаты <strong id="active-code">{roomCode}</strong></p>
            <p id="active-vision" className="room-code">Радиус обзора: {world.visionRadius}</p>
            <div id="joined"><p>Ваш позывной <strong>{seats[seat]?.nick}</strong></p>
              {phase === 'lobby' && lookPicker}
              {phase === 'lobby' && seat === world.hostSeat && <button id="room-settings" className="secondary" type="button" disabled={busy} onClick={() => openSettings('room')}>Настройки комнаты</button>}
              {phase === 'lobby' && <button id="start" className="primary" type="button" disabled={disabled || count !== limit}
                onClick={() => action('start',{round:world.round})}>{count === limit ? 'Начать матч' : `Ждём экипаж · ${count} / ${limit}`}</button>}
              {phase === 'match' && <button className="primary" type="button" disabled={!role} onClick={() => setModal('role')}>Посмотреть свою роль</button>}
              <button id="leave" className="secondary" type="button" disabled={busy} onClick={() => action('leave')}>Покинуть лобби</button>
            </div>
            {error && !settings && <p className="error" role="alert">{error}</p>}
          </section>
          <section className="roster"><div className="roster-title"><h2>Экипаж</h2><output aria-label="Игроков в лобби">{count} / {limit}</output></div>
            <ol id="seats" aria-live="polite">{roster}</ol>
          </section>
        </>}
      </aside></div>}
      {!laptop && !solo && error && <p className="error game-notice" role="alert">{error}</p>}
      {solo && <button id="leave-solo" className="secondary" type="button" onClick={() => showScreen('menu')}>В главное меню</button>}
    </main>}

    {modal === 'guide' && <Modal id="guide" label="guide-title" onClose={() => setModal(null)}>
      <div className="dialog-head"><h2 id="guide-title">Как играть</h2><button type="button" className="close" aria-label="Закрыть" onClick={() => setModal(null)}>×</button></div>
      <ol><li>Перемещайтесь с помощью WASD, стрелок или экранных кнопок.</li><li>Подойдите к ноутбуку и нажмите E, чтобы открыть панель экипажа.</li><li>Отправьте код комнаты друзьям и запустите матч, когда заняты все места.</li></ol>
      <button type="button" className="primary close" onClick={() => setModal(null)}>Понятно</button>
    </Modal>}
    {settings && <Modal id="room-config" label="room-config-title" onClose={() => setSettings(null)}>
      <h2 id="room-config-title">{settings.mode === 'solo' ? 'Настройки обзора' : 'Настройки комнаты'}</h2>
      <form id="room-config-form" onSubmit={saveSettings}>
        {settings.mode !== 'solo' && <fieldset id="room-limit-field"><label htmlFor="room-limit">Количество игроков</label>
          <select id="room-limit" value={settings.limit} onChange={event => setSettings({...settings,limit:Number(event.target.value)})}>
            {[2,3,4].map(value => <option key={value}>{value}</option>)}
          </select>
        </fieldset>}
        <label htmlFor="vision-radius">Радиус обзора</label><select id="vision-radius" value={settings.visionRadius} onChange={event => setSettings({...settings,visionRadius:Number(event.target.value)})}>
          {visionRadii.map((value,index) => <option key={value} value={value}>{visionNames[index]} · {value}</option>)}
        </select>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={settings.mode === 'room' && disabled}>Сохранить</button>
        <button className="secondary" type="button" onClick={() => setSettings(null)}>Отмена</button>
      </form>
    </Modal>}
    {modal === 'role' && role && <Modal id="role-card" label="role-title" className={role === 'impostor' ? 'impostor' : ''} onClose={() => setModal(null)}>
      <p className="role-label">Ваша тайная роль</p><Art id="role-avatar" cosmetic={seats[seat]?.cosmetic ?? cosmetic} />
      <h2 id="role-title">{role === 'impostor' ? 'Предатель' : 'Член экипажа'}</h2>
      <p id="role-detail">{role === 'impostor' ? 'Вы единственный предатель на борту. Сохраните роль в тайне.' : 'Наблюдайте за перемещениями остальных.'}</p>
      <button className="primary" type="button" onClick={() => setModal(null)}>Вернуться на карту</button>
    </Modal>}
  </>;
}
