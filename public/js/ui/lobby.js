// Lobby screen: room code, share buttons, seats, host controls.
import { $, escapeHtml, inviteLink } from './screens.js';
import { toast } from '../effects.js';
import { COLOR_HEX } from '../config.js';

const SEAT_PREVIEW = ['red', 'green', 'yellow', 'blue'];
const SEATING = { 2: ['red', 'yellow'], 3: ['red', 'green', 'yellow'], 4: ['red', 'green', 'yellow', 'blue'] };

export function initLobby({ onAddBot, onStart, onKick, onLeave }) {
  $('#btn-add-bot').addEventListener('click', onAddBot);
  $('#btn-start').addEventListener('click', onStart);
  $('#btn-lobby-leave').addEventListener('click', onLeave);
  $('#seat-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-kick]');
    if (b) onKick(b.dataset.kick);
  });

  const copy = async () => {
    const link = inviteLink($('#room-code').textContent);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ludo', text: 'Join my Ludo game!', url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      toast('Invite link copied ✓', 'good');
    } catch {
      toast(link);
    }
  };
  $('#btn-copy').addEventListener('click', copy);
  $('#room-code').addEventListener('click', copy);
}

export function renderLobby(room, meId) {
  $('#room-code').textContent = room.code;
  const link = inviteLink(room.code);
  $('#btn-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`🎲 Ludo khelte hain! Join my room ${room.code}\n${link}`)}`;

  const isHost = room.hostId === meId;
  const n = room.players.length;
  const preview = SEATING[Math.max(2, n)] || SEAT_PREVIEW;

  const rows = room.players.map((p, i) => {
    const color = n >= 2 ? preview[i] : SEAT_PREVIEW[i];
    const tags = [p.id === room.hostId ? 'Host' : '', p.isBot ? 'Bot' : '', p.id === meId ? 'You' : '', !p.connected ? 'Offline' : '']
      .filter(Boolean)
      .join(' · ');
    const canKick = isHost && p.id !== meId;
    const inVoice = (room.voice || []).includes(p.id);
    return `<li class="seat" data-id="${p.id}">
      <span class="avatar" style="background:${COLOR_HEX[color]}">${p.isBot ? '🤖' : escapeHtml(p.name[0].toUpperCase())}</span>
      <span class="who"><b>${escapeHtml(p.name)}</b><small>${tags || 'Player'}</small></span>
      ${inVoice ? '<span class="vtag" title="In voice">🎙</span>' : ''}
      ${canKick ? `<button class="kick" data-kick="${p.id}" aria-label="Remove">✕</button>` : ''}
    </li>`;
  });
  for (let k = n; k < 4; k++) rows.push('<li class="seat empty">Waiting for player…</li>');
  $('#seat-list').innerHTML = rows.join('');
  $('#seat-count').textContent = `${n}/4`;

  $('#host-controls').style.display = isHost ? 'flex' : 'none';
  $('#wait-host').style.display = isHost ? 'none' : 'block';
  $('#btn-add-bot').disabled = n >= 4;
  $('#btn-start').disabled = n < 2;
}
