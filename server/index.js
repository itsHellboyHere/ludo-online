// Entry point: serves the web app and handles real-time multiplayer.
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const RoomManager = require('./rooms/RoomManager');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, pingInterval: 10000, pingTimeout: 8000 });
const rooms = new RoomManager(io);

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.rooms.size }));
// Invite links like /r/ABCDE open the same app
app.get('/r/:code', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

io.on('connection', (socket) => {
  let room = null;
  let playerId = null;

  // Wrap handlers so errors go back to the client instead of crashing
  const on = (event, handler) =>
    socket.on(event, (payload = {}, ack = () => {}) => {
      if (typeof ack !== 'function') ack = () => {};
      try {
        const result = handler(payload || {});
        ack({ ok: true, ...(result || {}) });
      } catch (e) {
        ack({ ok: false, error: e.message });
      }
    });

  const enter = (r, p) => {
    room = r;
    playerId = p.id;
    socket.join(r.code);
    r.broadcastState();
    return { code: r.code, playerId: p.id, state: r.snapshot(), chat: r.comms.history };
  };

  on('room:create', ({ name }) => {
    const r = rooms.create();
    const p = r.addHuman(name, socket.id);
    return enter(r, p);
  });

  on('room:join', ({ code, name }) => {
    const r = rooms.get(code);
    if (!r) throw new Error('Room not found. Check the code.');
    const p = r.addHuman(name, socket.id);
    return enter(r, p);
  });

  on('room:rejoin', ({ code, playerId: pid }) => {
    const r = rooms.get(code);
    if (!r) throw new Error('Room expired');
    const p = r.reconnect(pid, socket.id);
    if (!p || p.left) throw new Error('Seat not found');
    return enter(r, p);
  });

  const need = () => {
    if (!room) throw new Error('Not in a room');
    return room;
  };

  on('room:addBot', () => need().addBot(playerId));
  on('room:kick', ({ playerId: target }) => need().kick(playerId, target));
  on('game:start', () => need().start(playerId));
  on('game:rematch', () => need().rematch(playerId));
  on('game:roll', () => need().roll(playerId));
  on('game:move', ({ token }) => need().move(playerId, Number(token)));
  on('room:leave', () => {
    need().leave(playerId);
    socket.leave(room.code);
    room = null;
    playerId = null;
  });

  // ---------- text chat ----------
  on('chat:send', ({ text }) => {
    need().comms.addChat(playerId, text);
  });

  // ---------- voice chat (WebRTC signaling) ----------
  on('voice:join', () => need().comms.joinVoice(playerId));
  on('voice:leave', () => need().comms.leaveVoice(playerId));
  socket.on('voice:signal', ({ to, data } = {}) => {
    if (room && playerId && to && data) room.comms.relay(playerId, String(to), data);
  });

  // Quick emoji reactions (rate-limited)
  let lastReaction = 0;
  socket.on('reaction', ({ emoji } = {}) => {
    const allowed = ['😂', '😡', '🔥', '👏', '😭', '😎'];
    if (!room || !allowed.includes(emoji) || Date.now() - lastReaction < 1200) return;
    lastReaction = Date.now();
    io.to(room.code).emit('reaction', { playerId, emoji });
  });

  socket.on('disconnect', () => {
    if (room) room.disconnect(socket.id);
  });
});

server.listen(PORT, () => console.log(`Ludo server running on http://localhost:${PORT}`));
