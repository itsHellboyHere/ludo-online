// Real-time voice chat: peer-to-peer WebRTC audio between everyone in the room
// who turned their mic on. The server only relays the connection handshake.
import { socket, request } from './net.js';

const SPEAK_THRESHOLD = 0.035; // RMS level counted as "speaking"

export class Voice {
  constructor({ onChange, onSpeaking, onError }) {
    this.onChange = onChange || (() => {});
    this.onSpeaking = onSpeaking || (() => {});
    this.onError = onError || (() => {});
    this.state = 'off'; // off | connecting | on
    this.muted = false;
    this.meId = null;
    this.stream = null;
    this.iceServers = [];
    this.peers = new Map(); // playerId -> { pc, audio, pending: [] }
    this.levels = new Map(); // playerId -> analyser
    this.speaking = new Set();
    this.ctx = null;
    this.meter = null;

    socket.on('voice:signal', (m) => this.onSignal(m).catch((e) => console.warn('voice signal', e)));
    socket.on('voice:left', ({ playerId }) => this.dropPeer(playerId));
  }

  get active() {
    return this.state !== 'off';
  }

  /** Turn mic on and connect to everyone already talking */
  async join(meId) {
    if (this.state !== 'off') return;
    this.meId = meId;
    this.setState('connecting');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Voice is not supported in this browser');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.muted = false;
      this.watchLevel(meId, this.stream);
      const res = await request('voice:join');
      this.iceServers = res.iceServers || [];
      this.setState('on');
      // The newcomer calls everyone already in voice
      for (const peerId of res.peers) await this.call(peerId);
    } catch (e) {
      const msg =
        e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
          ? 'Mic permission denied — allow microphone to talk'
          : (e && e.message) || 'Could not start voice';
      this.cleanup();
      this.onError(msg);
    }
  }

  async leave() {
    if (this.state === 'off') return;
    this.cleanup();
    await request('voice:leave').catch(() => {});
  }

  /** Reconnect after a network drop (socket id changed, old peers are gone) */
  async rejoin(meId) {
    if (this.state === 'off') return;
    this.cleanup();
    await this.join(meId);
  }

  toggleMute() {
    if (!this.stream) return this.muted;
    this.muted = !this.muted;
    this.stream.getAudioTracks().forEach((t) => (t.enabled = !this.muted));
    this.onChange(this.state, this.muted);
    return this.muted;
  }

  // ---------- peer connections ----------
  createPeer(peerId) {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer = { pc, audio: null, pending: [] };
    this.peers.set(peerId, peer);

    this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));

    pc.onicecandidate = (e) => {
      if (e.candidate) socket.emit('voice:signal', { to: peerId, data: { candidate: e.candidate.toJSON() } });
    };
    pc.ontrack = (e) => {
      const remote = e.streams[0] || new MediaStream([e.track]);
      if (!peer.audio) {
        peer.audio = document.createElement('audio');
        peer.audio.autoplay = true;
        peer.audio.setAttribute('playsinline', '');
        peer.audio.className = 'voice-audio';
        document.body.append(peer.audio);
      }
      peer.audio.srcObject = remote;
      peer.audio.play().catch(() => {});
      this.watchLevel(peerId, remote);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        // Try one ICE restart before giving up on this peer
        if (!peer.restarted) {
          peer.restarted = true;
          this.renegotiate(peerId, true).catch(() => this.dropPeer(peerId));
        } else this.dropPeer(peerId);
      }
    };
    return peer;
  }

  async call(peerId) {
    const peer = this.peers.get(peerId) || this.createPeer(peerId);
    await this.renegotiate(peerId, false, peer);
  }

  async renegotiate(peerId, iceRestart, peer = this.peers.get(peerId)) {
    if (!peer) return;
    const offer = await peer.pc.createOffer({ iceRestart, offerToReceiveAudio: true });
    await peer.pc.setLocalDescription(offer);
    socket.emit('voice:signal', { to: peerId, data: { sdp: peer.pc.localDescription.toJSON() } });
  }

  async onSignal({ from, data }) {
    if (this.state !== 'on' || !data) return;
    let peer = this.peers.get(from);
    if (!peer) peer = this.createPeer(from);
    const pc = peer.pc;

    if (data.sdp) {
      await pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice:signal', { to: from, data: { sdp: pc.localDescription.toJSON() } });
      }
      // ICE candidates that arrived early
      for (const c of peer.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (data.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
      else peer.pending.push(data.candidate);
    }
  }

  dropPeer(peerId) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    try {
      peer.pc.close();
    } catch {}
    if (peer.audio) {
      peer.audio.srcObject = null;
      peer.audio.remove();
    }
    this.peers.delete(peerId);
    this.levels.delete(peerId);
    if (this.speaking.delete(peerId)) this.onSpeaking(new Set(this.speaking));
  }

  connectedPeers() {
    return [...this.peers.entries()].filter(([, p]) => p.pc.connectionState === 'connected').map(([id]) => id);
  }

  // ---------- speaking indicator ----------
  watchLevel(id, stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const src = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser); // not connected to speakers: no echo
      this.levels.set(id, { analyser, buf: new Float32Array(analyser.fftSize), src });
      if (!this.meter) this.meter = setInterval(() => this.measure(), 150);
    } catch (e) {
      console.warn('level meter', e);
    }
  }

  measure() {
    const now = new Set();
    for (const [id, l] of this.levels) {
      if (id === this.meId && this.muted) continue;
      l.analyser.getFloatTimeDomainData(l.buf);
      let sum = 0;
      for (let i = 0; i < l.buf.length; i++) sum += l.buf[i] * l.buf[i];
      if (Math.sqrt(sum / l.buf.length) > SPEAK_THRESHOLD) now.add(id);
    }
    const changed = now.size !== this.speaking.size || [...now].some((id) => !this.speaking.has(id));
    if (changed) {
      this.speaking = now;
      this.onSpeaking(new Set(now));
    }
  }

  // ---------- teardown ----------
  cleanup() {
    for (const id of [...this.peers.keys()]) this.dropPeer(id);
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.levels.clear();
    if (this.meter) clearInterval(this.meter);
    this.meter = null;
    this.speaking = new Set();
    this.onSpeaking(new Set());
    this.muted = false;
    this.setState('off');
  }

  setState(s) {
    this.state = s;
    this.onChange(this.state, this.muted);
  }
}
