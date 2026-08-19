import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

export function useSocket(token) {
  const socketRef = useRef(null);
  // A dummy re-render trigger: bumping this forces the hook to reflect a new
  // socketRef.current on the next render without reading the ref during render.
  const [, setSocketTick] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [connectError, setConnectError] = useState(null);
  const [authError, setAuthError] = useState(false);

  useEffect(() => {
    if (!token) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSocketTick((t) => t + 1);
      setIsConnected(false);
      return;
    }

    const newSocket = io(SOCKET_URL, { auth: { token } });

    newSocket.on('connect', () => {
      setConnectError(null);
      setAuthError(false);
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('connect_error', (err) => {
      setIsConnected(false);
      if (err.message === 'AUTH_REQUIRED' || err.message === 'AUTH_INVALID') {
        setAuthError(true);
      } else {
        setConnectError(err.message);
      }
    });

    socketRef.current = newSocket;
    setSocketTick((t) => t + 1);

    return () => {
      newSocket.disconnect();
    };
  }, [token]);

  // Reading the ref here (not inside an effect/handler) is intentional: this
  // hook's only job is to hand the current socket instance to its caller, and
  // socketTick above forces a fresh read whenever the ref actually changes.
  // eslint-disable-next-line react-hooks/refs
  const socket = socketRef.current;

  return { socket, isConnected, connectError, authError };
}
