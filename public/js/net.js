// Thin wrapper around Socket.IO with promise-based requests and session memory.
const SESSION_KEY = 'ludo.session';

export const socket = window.io({ transports: ['websocket', 'polling'] });

export function request(event, payload = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server not responding')), 8000);
    socket.emit(event, payload, (res) => {
      clearTimeout(timer);
      if (res && res.ok) resolve(res);
      else reject(new Error((res && res.error) || 'Something went wrong'));
    });
  });
}

export const session = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  },
  set(code, playerId) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ code, playerId }));
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  },
};

export const savedName = {
  get() {
    try {
      return localStorage.getItem('ludo.name') || '';
    } catch {
      return '';
    }
  },
  set(v) {
    try {
      localStorage.setItem('ludo.name', v);
    } catch {}
  },
};
