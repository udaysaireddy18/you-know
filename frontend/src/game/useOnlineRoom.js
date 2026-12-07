import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket, online, wakeArena, IS_LOCAL_HOST } from '../services/socket';

const TOKEN_KEY = 'yk_room_session';

function saveSession(code, token) {
  try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ code, token })); } catch { /* ignore */ }
}
function readSession() {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function clearSession() {
  try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

/**
 * Thin client for the authoritative Socket.IO room. The client never mutates
 * cards locally — every event waits for a `room:state` snapshot from the server.
 */
export default function useOnlineRoom({ onEvent } = {}) {
  const socketRef = useRef(null);
  const sessionRef = useRef(readSession());
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const [status, setStatus] = useState('idle'); // idle | connecting | connected | reconnecting | disconnected
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const [event, setEvent] = useState(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    let downTimer = null;

    const clearDownTimer = () => {
      if (downTimer) {
        clearTimeout(downTimer);
        downTimer = null;
      }
    };

    const handleConnect = async () => {
      clearDownTimer();
      setStatus('connected');
      setClosed(false);
      setError('');
      const session = sessionRef.current;
      if (session?.code && session?.token && !state) {
        try {
          const res = await online.reconnect(session);
          setState(res.state);
          setError('');
        } catch (err) {
          if (/not found|invalid|removed|gone/i.test(err.message)) {
            clearSession();
            sessionRef.current = null;
          }
          setError(err.message);
        }
      }
    };
    const handleDisconnect = () => setStatus('reconnecting');
    const handleConnectError = () => {
      setError(IS_LOCAL_HOST
        ? 'Cannot reach the arena server. Is the backend running?'
        : 'The arena server is waking up. Give it a moment — we retry automatically.');
      if (IS_LOCAL_HOST) {
        setStatus('disconnected');
        return;
      }
      // A sleeping free-tier host rejects the first handshakes while it boots.
      // Keep retrying instead of throwing the player onto an error screen.
      setStatus('reconnecting');
      if (!downTimer) {
        downTimer = setTimeout(() => {
          downTimer = null;
          setStatus('disconnected');
        }, 100_000);
      }
    };
    const handleState = (next) => {
      setState(next);
      setError('');
      if (next?.room?.status === 'closed') setClosed(true);
    };
    const handleEvent = (next) => {
      setEvent(next);
      onEventRef.current?.(next);
    };
    const handleError = (err) => setError(err?.message || 'Arena error.');
    const handleClosed = (payload) => {
      setClosed(true);
      setStatus('idle');
      setState(null);
      clearSession();
      sessionRef.current = null;
      setError(payload?.reason || 'The room was closed.');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('room:state', handleState);
    socket.on('room:event', handleEvent);
    socket.on('room:error', handleError);
    socket.on('room:closed', handleClosed);

    let cancelled = false;
    if (socket.connected) {
      handleConnect();
    } else {
      setStatus('connecting');
      // Warm a sleeping host before opening the socket (no-op in local dev).
      wakeArena().finally(() => {
        if (cancelled) return;
        socket.connect();
      });
    }

    return () => {
      cancelled = true;
      clearDownTimer();
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('room:state', handleState);
      socket.off('room:event', handleEvent);
      socket.off('room:error', handleError);
      socket.off('room:closed', handleClosed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyAck = useCallback((res, { persist = true } = {}) => {
    if (res?.state) setState(res.state);
    if (res?.code && res?.token) {
      sessionRef.current = { code: res.code, token: res.token };
      if (persist) saveSession(res.code, res.token);
    }
    setStatus('connected');
    setClosed(false);
    setError('');
    return res;
  }, []);

  const createRoom = useCallback(async (payload) => {
    setStatus('connecting');
    setError('');
    try {
      const res = await online.createRoom(payload);
      return applyAck(res);
    } catch (err) {
      setStatus('connected');
      setError(err.message);
      throw err;
    }
  }, [applyAck]);

  const joinRoom = useCallback(async (payload) => {
    setStatus('connecting');
    setError('');
    try {
      const res = await online.joinRoom(payload);
      return applyAck(res);
    } catch (err) {
      setStatus('connected');
      setError(err.message);
      throw err;
    }
  }, [applyAck]);

  const reconnect = useCallback(async (session) => {
    if (!session?.code || !session?.token) return null;
    try {
      const res = await online.reconnect(session);
      sessionRef.current = { code: res.code, token: res.token };
      saveSession(res.code, res.token);
      return applyAck(res);
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [applyAck]);

  const leave = useCallback(async () => {
    try { await online.leave(); } catch { /* already gone */ }
    setState(null);
    setClosed(false);
    setStatus('idle');
    clearSession();
    sessionRef.current = null;
  }, []);

  const act = useCallback(async (fn) => {
    setError('');
    try {
      const res = await fn();
      if (res?.state) setState(res.state);
      return res;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  return {
    status,
    state,
    room: state?.room || null,
    game: state?.game || null,
    selfId: state?.selfId || null,
    error,
    closed,
    event,
    setError,
    createRoom,
    joinRoom,
    reconnect,
    leave,
    clearError: () => setError(''),
    action: {
      ready: (v) => act(() => online.ready(v)),
      addBot: (d) => act(() => online.addBot(d)),
      removeBot: (id) => act(() => online.removeBot(id)),
      start: () => act(() => online.start()),
      rematch: () => act(() => online.rematch()),
      voteRematch: () => act(() => online.voteRematch()),
      play: (cardId, color, declareUno) => act(() => online.play(cardId, color, declareUno)),
      draw: () => act(() => online.draw()),
      pass: () => act(() => online.pass()),
      uno: () => act(() => online.uno()),
      catchUno: (targetId) => act(() => online.catchUno(targetId)),
      challenge: (targetId) => act(() => online.challenge(targetId)),
      declineChallenge: () => act(() => online.declineChallenge()),
      nextRound: () => act(() => online.nextRound()),
      forfeit: () => act(() => online.forfeit()),
    },
    hasSession: Boolean(readSession()),
    session: sessionRef.current,
  };
}
