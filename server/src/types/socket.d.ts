declare module 'socket.io' {
  interface SocketData {
    userId?: string;
  }
}

export type SocketUserId = string;
