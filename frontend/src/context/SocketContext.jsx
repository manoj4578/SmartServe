import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastPong, setLastPong] = useState(null);

  useEffect(() => {
    const activeSocket = connectSocket(token);
    setSocket(activeSocket);

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    const onPong = (data) => setLastPong(data);

    activeSocket.on('connect', onConnect);
    activeSocket.on('disconnect', onDisconnect);
    activeSocket.on('server_pong', onPong);

    if (activeSocket.connected) {
      setIsConnected(true);
    }

    return () => {
      activeSocket.off('connect', onConnect);
      activeSocket.off('disconnect', onDisconnect);
      activeSocket.off('server_pong', onPong);
    };
  }, [token]);

  const pingServer = () => {
    if (socket && isConnected) {
      socket.emit('client_ping', { fromUser: user?.email || 'guest', time: Date.now() });
    }
  };

  return (
    <SocketContext.Provider value={{ socket, isConnected, lastPong, pingServer }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

