// App entry: wires screens, socket events and the game controller together.
import { socket, request, session } from './net.js';
import { showScreen, $, $$ } from './ui/screens.js';
import { initHome } from './ui/home.js';
import { initLobby, renderLobby } from './ui/lobby.js';
import { initGameOver, showGameOver, hideGameOver } from './ui/gameOver.js';
import { GameController } from './gameController.js';
import { toast, floatEmoji } from './effects.js';
import { sfx } from './sound.js';
import { Voice } from './voice.js';
import { CommsUI } from './ui/comms.js';

const app = { room: null, meId: null };

// Inside the Android app (WebView) hide the "download app" link
if (/; wv\)/.test(navigator.userAgent)) document.documentElement.classList.add('in-app');

const game = new GameController({
  onRoll: () => act('game:roll'),
  onMove: (token) => act('game:move', { token }),
});

// ---------- voice + chat ----------
const voice = new Voice({
  onChange: () => comms && (comms.renderVoice(), comms.paintIndicators()),
  onSpeaking: (set) => comms && comms.setSpeaking(set),
  onError: (msg) => toast(msg, 'error'),
});
const comms = new CommsUI({
  voice,
  send: (text) => act('chat:send', { text }),
  getRoom: () => app.room,
  getMe: () => app.meId,
});

async function act(event, payload) {
  try {
    await request(event, payload);
  } catch (e) {
    // Late taps (e.g. after an auto-move) are harmless — only show real problems
    if (!/turn|Roll first|cannot move|time to roll/i.test(e.message)) toast(e.message, 'error');
    game.render();
  }
}

function enterRoom(res) {
  app.meId = res.playerId;
  game.setMe(res.playerId);
  session.set(res.code, res.playerId);
  comms.setHistory(res.chat);
  history.replaceState(null, '', `/r/${res.code}`);
  onRoomState(res.state);
}

function exitToHome(message) {
  voice.leave();
  comms.reset();
  session.clear();
  app.room = null;
  app.meId = null;
  game.reset();
  hideGameOver();
  history.replaceState(null, '', '/');
  showScreen('home');
  if (message) toast(message);
}

function onRoomState(room) {
  if (!app.meId) return;
  const prevStatus = app.room && app.room.status;
  app.room = room;
  $('#game-code').textContent = room.code;

  if (room.status === 'lobby') {
    hideGameOver();
    game.reset();
    renderLobby(room, app.meId);
    showScreen('lobby');
    comms.renderVoice();
    comms.paintIndicators();
    return;
  }

  showScreen('game');
  game.setRoom(room);
  comms.renderVoice();
  comms.paintIndicators();

  if (room.status === 'over') {
    // wait for the last move animation before showing results
    const show = () => (game.busy ? setTimeout(show, 200) : showGameOver(app.room, app.meId));
    setTimeout(show, prevStatus === 'playing' ? 600 : 0);
  }
}

// ---------- screens ----------
initHome({
  onCreate: async (name) => {
    sfx.unlock();
    try {
      enterRoom(await request('room:create', { name }));
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  onJoin: async (code, name) => {
    sfx.unlock();
    try {
      enterRoom(await request('room:join', { code, name }));
    } catch (e) {
      toast(e.message, 'error');
    }
  },
});

initLobby({
  onAddBot: () => act('room:addBot'),
  onStart: () => act('game:start'),
  onKick: (playerId) => act('room:kick', { playerId }),
  onLeave: async () => {
    await request('room:leave').catch(() => {});
    exitToHome();
  },
});

initGameOver({
  onRematch: () => act('game:rematch'),
  onExit: async () => {
    await request('room:leave').catch(() => {});
    exitToHome();
  },
});

$('#btn-game-leave').addEventListener('click', async () => {
  if (app.room && app.room.status === 'playing' && !confirm('Leave this game? Your tokens will be removed.')) return;
  await request('room:leave').catch(() => {});
  exitToHome();
});

const soundBtn = $('#btn-sound');
const paintSound = () => (soundBtn.textContent = sfx.isMuted() ? '🔇' : '🔊');
paintSound();
soundBtn.addEventListener('click', () => {
  sfx.toggle();
  paintSound();
});

$$('#reactions button').forEach((b) =>
  b.addEventListener('click', () => socket.emit('reaction', { emoji: b.textContent }))
);

// ---------- socket ----------
socket.on('room:state', onRoomState);
socket.on('game:event', (ev) => {
  if (!app.meId) return;
  game.enqueue(ev);
});
socket.on('reaction', ({ playerId, emoji }) => {
  if (!app.room) return;
  const p = app.room.players.find((x) => x.id === playerId);
  const card = p && p.color && $(`.pcard[data-color="${p.color}"]`);
  floatEmoji(card && app.room.status !== 'lobby' ? card : $('#board'), emoji);
  sfx.pop();
});
socket.on('chat:msg', (msg) => app.meId && comms.onMessage(msg));
socket.on('room:kicked', () => exitToHome('Host removed you from the room'));

// Rejoin automatically after refresh or network drop
socket.on('connect', async () => {
  const s = session.get();
  if (!s) return;
  try {
    const res = await request('room:rejoin', s);
    game.reset();
    enterRoom(res);
    if (voice.active) voice.rejoin(res.playerId); // old voice links died with the socket
  } catch {
    exitToHome(app.meId ? 'That game has ended' : undefined);
  }
});
socket.on('disconnect', () => app.meId && toast('Connection lost — reconnecting…', 'error'));

// PWA: offline shell + install support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
