import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  connectSocket,
  disconnectSocket,
  getSocket,
} from "../services/socket";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("conexaToken");

    if (!token) {
      setSocket(null);
      setConnected(false);
      return;
    }

    const currentSocket = connectSocket(token);

    if (!currentSocket) {
      return;
    }

    setSocket(currentSocket);
    setConnected(currentSocket.connected);

    const handleConnect = () => {
      setConnected(true);
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    currentSocket.on(
      "connect",
      handleConnect
    );

    currentSocket.on(
      "disconnect",
      handleDisconnect
    );

    return () => {
      currentSocket.off(
        "connect",
        handleConnect
      );

      currentSocket.off(
        "disconnect",
        handleDisconnect
      );
    };
  }, []);

  const disconnect = () => {
    disconnectSocket();

    setSocket(null);
    setConnected(false);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        disconnect,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);

  if (!context) {
    throw new Error(
      "useSocket must be used inside SocketProvider"
    );
  }

  return context;
};

export default SocketContext;