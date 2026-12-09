// Home screen: name, create room, join by code.
import { $ } from './screens.js';
import { savedName } from '../net.js';
import { toast } from '../effects.js';

export function initHome({ onCreate, onJoin }) {
  const nameInput = $('#name-input');
  const codeInput = $('#code-input');
  nameInput.value = savedName.get();

  // Invite link: /r/ABCDE pre-fills the code
  const m = location.pathname.match(/^\/r\/([A-Za-z0-9]{5})/);
  if (m) codeInput.value = m[1].toUpperCase();

  const getName = () => {
    const name = nameInput.value.trim();
    if (!name) {
      toast('Enter your name first', 'error');
      nameInput.focus();
      return null;
    }
    savedName.set(name);
    return name;
  };

  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  $('#btn-create').addEventListener('click', () => {
    const name = getName();
    if (name) onCreate(name);
  });

  const join = () => {
    const name = getName();
    const code = codeInput.value.trim();
    if (!name) return;
    if (code.length !== 5) {
      toast('Room code has 5 letters', 'error');
      codeInput.focus();
      return;
    }
    onJoin(code, name);
  };
  $('#btn-join').addEventListener('click', join);
  codeInput.addEventListener('keydown', (e) => e.key === 'Enter' && join());
}
