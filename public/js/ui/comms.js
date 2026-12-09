// Chat sheet, chat bubbles, voice buttons and speaking indicators.
import { $, $$, escapeHtml } from './screens.js';
import { COLOR_HEX } from '../config.js';
import { toast } from '../effects.js';
import { sfx, buzz } from '../sound.js';

const QUICK = ['Jaldi chalo! ⏩', 'Kya chaal hai 🔥', 'Bach gaya 😅', 'Ab tu gaya 😈', 'Six do bhagwan 🙏', 'GG 👏', 'Haha 😂', 'Ruko zara ✋'];

export class CommsUI {
  constructor({ voice, send, getRoom, getMe }) {
    this.voice = voice;
    this.send = send;
    this.getRoom = getRoom;
    this.getMe = getMe;
    this.messages = [];
    this.unread = 0;
    this.speaking = new Set();
    this.open = false;

    $('#quick-row').innerHTML = QUICK.map((q) => `<button type="button">${escapeHtml(q)}</button>`).join('');
    $('#quick-row').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) this.submit(b.textContent);
    });
    $('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#chat-input');
      if (this.submit(input.value)) input.value = '';
    });
    $$('[data-chat-btn]').forEach((b) => b.addEventListener('click', () => this.openSheet()));
    $$('[data-close-chat]').forEach((b) => b.addEventListener('click', () => this.closeSheet()));
    $$('[data-voice-btn]').forEach((b) => b.addEventListener('click', () => this.voiceTap()));
    $('#voice-status').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'join') this.voiceTap();
      if (b.dataset.act === 'leave') this.voice.leave();
      if (b.dataset.act === 'mute') this.voice.toggleMute();
    });
    this.renderVoice();
  }

  // ---------- chat ----------
  submit(text) {
    text = String(text || '').trim();
    if (!text) return false;
    this.send(text);
    return true;
  }

  setHistory(list) {
    this.messages = [...(list || [])];
    this.unread = 0;
    this.renderList();
    this.renderBadge();
  }

  reset() {
    this.setHistory([]);
    this.closeSheet();
  }

  onMessage(msg) {
    this.messages.push(msg);
    if (this.messages.length > 80) this.messages.shift();
    this.renderList();
    const mine = msg.playerId === this.getMe();
    if (!this.open && !mine && !msg.system) {
      this.unread++;
      this.renderBadge();
      this.bubble(msg);
      sfx.pop();
      buzz(15);
    }
  }

  openSheet() {
    this.open = true;
    $('#chat-sheet').hidden = false;
    this.unread = 0;
    this.renderBadge();
    this.renderList();
    this.renderVoice();
    // focusing would pop the keyboard on phones; only on desktop
    if (window.matchMedia('(pointer: fine)').matches) setTimeout(() => $('#chat-input').focus(), 250);
  }

  closeSheet() {
    this.open = false;
    $('#chat-sheet').hidden = true;
    $('#chat-input').blur();
  }

  renderBadge() {
    $$('[data-chat-btn] .badge').forEach((b) => {
      b.hidden = this.unread === 0;
      b.textContent = this.unread > 9 ? '9+' : String(this.unread);
    });
  }

  renderList() {
    if (!this.open) return;
    const me = this.getMe();
    const list = $('#chat-list');
    if (!this.messages.length) {
      list.innerHTML = '<li class="chat-empty">No messages yet — say hi 👋</li>';
      return;
    }
    list.innerHTML = this.messages
      .map((m) => {
        if (m.system) return `<li class="sys"><span class="txt">${escapeHtml(m.text)}</span></li>`;
        const color = COLOR_HEX[this.colorOf(m.playerId) || m.color] || '#a78bfa';
        return `<li class="${m.playerId === me ? 'me' : ''}"><span class="who" style="color:${color}">${escapeHtml(m.name)}</span><span class="txt">${escapeHtml(m.text)}</span></li>`;
      })
      .join('');
    list.scrollTop = list.scrollHeight;
  }

  colorOf(playerId) {
    const room = this.getRoom();
    const p = room && room.players.find((x) => x.id === playerId);
    return p && p.color;
  }

  /** Speech bubble next to the sender's card (game) or a toast (lobby) */
  bubble(msg) {
    const room = this.getRoom();
    const color = this.colorOf(msg.playerId);
    const card = room && room.status !== 'lobby' && color && $(`.pcard[data-color="${color}"]`);
    if (!card) {
      toast(`${msg.name}: ${msg.text}`);
      return;
    }
    const r = card.getBoundingClientRect();
    const b = document.createElement('div');
    const below = r.top < window.innerHeight / 2;
    b.className = `chat-bubble ${below ? 'below' : 'above'}`;
    b.textContent = msg.text;
    document.body.append(b);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - b.offsetWidth - 8);
    b.style.left = `${left}px`;
    b.style.top = below ? `${r.bottom + 10}px` : `${r.top - b.offsetHeight - 10}px`;
    b.animate(
      [
        { opacity: 0, transform: 'translateY(6px) scale(.9)' },
        { opacity: 1, transform: 'none', offset: 0.08 },
        { opacity: 1, transform: 'none', offset: 0.88 },
        { opacity: 0, transform: 'translateY(-4px)' },
      ],
      { duration: 3200, easing: 'ease-out' }
    ).finished.then(() => b.remove());
  }

  // ---------- voice ----------
  async voiceTap() {
    sfx.unlock();
    if (this.voice.state === 'off') {
      await this.voice.join(this.getMe());
      if (this.voice.state === 'on') toast('🎙 Voice on — tap mic to mute', 'good');
    } else if (this.voice.state === 'on') {
      const muted = this.voice.toggleMute();
      toast(muted ? '🔇 Muted' : '🎙 Unmuted');
    }
  }

  renderVoice() {
    const v = this.voice;
    $$('[data-voice-btn]').forEach((b) => {
      b.classList.toggle('on', v.state === 'on' && !v.muted);
      b.classList.toggle('muted', v.state === 'on' && v.muted);
      b.classList.toggle('connecting', v.state === 'connecting');
      b.classList.toggle('talking', v.state === 'on' && !v.muted && this.speaking.has(this.getMe()));
      const icon = v.state === 'off' ? '🎧' : v.muted ? '🔇' : '🎙️';
      b.querySelector('.vi').textContent = icon;
      const label = b.querySelector('.vl');
      if (label) label.textContent = v.state === 'off' ? 'Join voice' : v.state === 'connecting' ? 'Connecting…' : v.muted ? 'Muted' : 'Voice on';
    });

    const room = this.getRoom();
    const inVoice = room && room.voice ? room.voice.length : 0;
    $('#voice-status').innerHTML =
      v.state === 'off'
        ? `<span>${inVoice ? `${inVoice} in voice` : 'Voice off'}</span><button class="btn" data-act="join">🎧 Join</button>`
        : `<span>${inVoice} in voice</span><button class="btn" data-act="mute">${v.muted ? 'Unmute' : 'Mute'}</button><button class="btn" data-act="leave">Leave</button>`;
  }

  setSpeaking(set) {
    this.speaking = set;
    this.paintIndicators();
    this.renderVoice();
  }

  /** Mic badges + speaking glow on player cards and lobby seats */
  paintIndicators() {
    const room = this.getRoom();
    if (!room) return;
    const inVoice = new Set(room.voice || []);
    const me = this.getMe();
    for (const p of room.players) {
      if (!p.color) continue;
      const card = $(`.pcard[data-color="${p.color}"]`);
      if (!card) continue;
      card.classList.toggle('in-voice', inVoice.has(p.id));
      card.classList.toggle('speaking', this.speaking.has(p.id));
      card.classList.toggle('voice-muted', p.id === me && this.voice.muted);
    }
    $$('#seat-list .seat[data-id]').forEach((seat) => {
      seat.classList.toggle('speaking', this.speaking.has(seat.dataset.id));
    });
  }
}
