import { useEffect, useRef, useState } from 'react';

export function useGameSocket(enabled,onEvent,onDisconnect) {
  const [status,setStatus] = useState('idle');
  const socketRef = useRef(null);
  const listeners = useRef({onEvent,onDisconnect});
  const pending = useRef(new Map());
  const nextId = useRef(0);
  listeners.current = {onEvent,onDisconnect};

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let retry;
    const requests = pending.current;
    function cancelRequests() {
      for (const {timer,reject} of requests.values()) {
        clearTimeout(timer);
        reject(new Error('Связь с сервером потеряна.'));
      }
      requests.clear();
    }
    function connect() {
      if (!active) return;
      setStatus('connecting');
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${scheme}//${location.host}/ws`);
      socketRef.current = socket;
      socket.addEventListener('open',() => { if (active) setStatus('online'); });
      socket.addEventListener('message',event => {
        if (!active) return;
        const packet = JSON.parse(event.data);
        if (packet.type !== 'result') { listeners.current.onEvent(packet); return; }
        const request = requests.get(packet.id);
        if (!request) return;
        requests.delete(packet.id);
        clearTimeout(request.timer);
        if (packet.status === 200) request.resolve(packet.payload);
        else request.reject(new Error(packet.payload.error));
      });
      socket.addEventListener('close',() => {
        if (!active) return;
        socketRef.current = null;
        setStatus('offline');
        listeners.current.onDisconnect();
        cancelRequests();
        retry = setTimeout(connect,1200);
      });
    }
    const closeForNavigation = () => socketRef.current?.close();
    const restorePage = event => {
      if (event.persisted) location.reload();
    };
    window.addEventListener('pagehide',closeForNavigation);
    window.addEventListener('pageshow',restorePage);
    connect();
    return () => {
      active = false;
      clearTimeout(retry);
      window.removeEventListener('pagehide',closeForNavigation);
      window.removeEventListener('pageshow',restorePage);
      socketRef.current?.close();
      socketRef.current = null;
      cancelRequests();
    };
  },[enabled]);

  function send(type,payload = {}) {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Нет связи с сервером.'));
    const id = String(++nextId.current);
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => {
        pending.current.delete(id);
        reject(new Error('Сервер не ответил. Повторите попытку.'));
      },5000);
      pending.current.set(id,{resolve,reject,timer});
      socket.send(JSON.stringify({type,id,payload}));
    });
  }

  return {status:enabled ? status : 'idle',send};
}
