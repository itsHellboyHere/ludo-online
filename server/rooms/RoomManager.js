// Keeps all rooms in memory and cleans up idle ones.
const Room = require('./Room');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion
const EMPTY_ROOM_TTL = 10 * 60 * 1000; // keep an empty room 10 min for reconnects

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
    setInterval(() => this.sweep(), 60 * 1000).unref();
  }

  create() {
    let code;
    do {
      code = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    const room = new Room(code, this.io, (r) => (r.emptySince = Date.now()));
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase().trim());
  }

  sweep() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      const humansOnline = room.players.some((p) => !p.isBot && p.connected);
      if (humansOnline) {
        room.emptySince = null;
        continue;
      }
      if (!room.emptySince) room.emptySince = now;
      if (now - room.emptySince > EMPTY_ROOM_TTL) {
        room.clearTimer();
        this.rooms.delete(code);
      }
    }
  }
}

module.exports = RoomManager;
