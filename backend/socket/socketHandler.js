module.exports = (io) => {
  io.on('connection', (socket) => {
    console.log(`🟢 User kết nối: ${socket.id}`);

    socket.on('join-room', (roomId, callback) => {
      const room = io.sockets.adapter.rooms.get(roomId);
      const numClients = room ? room.size : 0;

      if (numClients >= 2) {
        if (callback) callback({ success: false, message: 'Phòng đã đầy!' });
        return;
      }

      socket.join(roomId);
      socket.roomId = roomId;

      if (callback) callback({ success: true, message: 'Tham gia phòng thành công!' });

      socket.to(roomId).emit('user-joined', socket.id);
      console.log(`👤 User ${socket.id} đã vào phòng ${roomId}`);
    });

    socket.on('play', (currentTime) => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('play', currentTime);
      }
    });

    socket.on('pause', () => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('pause');
      }
    });

    socket.on('seek', (currentTime) => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('seek', currentTime);
      }
    });

    socket.on('buffering', () => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('partner-buffering');
      }
    });

    socket.on('buffering-complete', () => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('partner-buffering-complete');
      }
    });

    socket.on('chat-message', (text) => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('chat-message', {
          senderId: socket.id,
          text: text,
          timestamp: new Date()
        });
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔴 User ngắt kết nối: ${socket.id}`);
      if (socket.roomId) {
        socket.to(socket.roomId).emit('user-left', socket.id);
      }
    });
  });
};
