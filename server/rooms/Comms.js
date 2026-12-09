// Text chat + voice-chat signaling for one room.
// Voice is peer-to-peer WebRTC (mesh, max 4 people). The server only relays
// the connection handshake ("signals") between players in the same room.

const MAX_HISTORY = 60;
const MAX_LEN = 200;
const CHAT_COOLDOWN_MS = 600;

class Comms {
  constructor(room) {
    this.room = room;
    this.history = [];
    this.voice = new Set(); // playerIds currently in voice
    this.lastChat = new Map();
  }

  // ---------- chat ----------
  addChat(playerId, rawText) {
    const p = this.room.players.find((x) => x.id === playerId);
    if (!p) throw new Error('Not in this room');
    const text = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
    if (!text) throw new Error('Empty message');
    const now = Date.now();
    if (now - (this.lastChat.get(playerId) || 0) < CHAT_COOLDOWN_MS) throw new Error('Slow down 🙂');
    this.lastChat.set(playerId, now);

    const msg = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      playerId,
      name: p.name,
      color: p.color || null,
      text,
      ts: now,
    };
    this.history.push(msg);
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.room.io.to(this.room.code).emit('chat:msg', msg);
    return msg;
  }

  systemMessage(text) {
    const msg = { id: `${Date.now()}-sys`, system: true, text, ts: Date.now() };
    this.history.push(msg);
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.room.io.to(this.room.code).emit('chat:msg', msg);
  }

  // ---------- voice ----------
  joinVoice(playerId) {
    const p = this.room.players.find((x) => x.id === playerId && !x.isBot);
    if (!p) throw new Error('Not in this room');
    if (!this.voice.has(playerId) && this.voice.size >= 4) throw new Error('Voice is full');
    const peers = [...this.voice].filter((id) => id !== playerId);
    this.voice.add(playerId);
    this.room.broadcastState();
    return { peers, iceServers: iceServers() };
  }

  leaveVoice(playerId) {
    if (!this.voice.delete(playerId)) return;
    this.room.io.to(this.room.code).emit('voice:left', { playerId });
    this.room.broadcastState();
  }

  /** Forward a WebRTC offer / answer / ICE candidate to one player */
  relay(fromId, toId, data) {
    if (!this.voice.has(fromId) || !this.voice.has(toId)) return;
    const target = this.room.players.find((p) => p.id === toId);
    if (!target || !target.socketId) return;
    this.room.io.to(target.socketId).emit('voice:signal', { from: fromId, data });
  }

  voiceList() {
    return [...this.voice];
  }
}

/**
 * STUN finds a direct path between phones. On strict mobile networks
 * (Jio / Airtel CGNAT) you also need a TURN relay — set these env vars on Render:
 *   TURN_URL=turn:global.relay.metered.ca:80,turns:global.relay.metered.ca:443?transport=tcp
 *   TURN_USERNAME=...   TURN_CREDENTIAL=...
 * or ICE_SERVERS='[{"urls":"stun:..."},{"urls":"turn:...","username":"..","credential":".."}]'
 */
function iceServers() {
  if (process.env.ICE_SERVERS) {
    try {
      return JSON.parse(process.env.ICE_SERVERS);
    } catch (e) {
      console.error('ICE_SERVERS is not valid JSON');
    }
  }
  const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  if (process.env.TURN_URL) {
    list.push({
      urls: process.env.TURN_URL.split(',').map((s) => s.trim()),
      username: process.env.TURN_USERNAME || '',
      credential: process.env.TURN_CREDENTIAL || '',
    });
  }
  return list;
}

module.exports = Comms;
