import { io } from 'socket.io-client';

const getDefaultSocketUrl = () => {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000`;
  }
  return 'http://localhost:5000';
};

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || getDefaultSocketUrl();

let socket = null;
let activeToken = null;

export const connectSocket = (token = null) => {
  const resolvedToken = token || localStorage.getItem('smartserve_token') || null;

  // If token changed (login, account switch, or logout), recreate connection cleanly
  if (socket && activeToken !== resolvedToken) {
    socket.auth = { token: resolvedToken };
    activeToken = resolvedToken;
    socket.disconnect();
    socket.connect();
    return socket;
  }

  if (!socket) {
    activeToken = resolvedToken;
    socket = io(SOCKET_URL, {
      autoConnect: true,
      auth: {
        token: resolvedToken,
      },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('[SOCKET] Connected to SmartServe real-time server:', socket.id);
    });

    socket.on('connect_error', (error) => {
      console.warn('[SOCKET] Connection warning:', error.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('[SOCKET] Disconnected:', reason);
    });
  }

  return socket;
};

export const getSocket = () => {
  if (!socket) {
    return connectSocket();
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    activeToken = null;
  }
};
