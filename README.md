# Ludo with Friends 🎲

**New:** real-time **voice chat** (WebRTC), **text chat** with quick phrases, and an **Android app** (`ludo_app/`, Flutter). GitHub Actions builds the APK.

Real-time multiplayer Ludo that runs in the browser. One person creates a room and shares the code or link, and friends join from their phones. No signup and no app store. It's also a PWA, so "Add to Home screen" makes it open like a normal app.

## Run it on your machine

```bash
npm install
npm start            # http://localhost:3000
```

To play on the same Wi‑Fi, friends open `http://<your-laptop-IP>:3000` on their phones.

## Put it online (friends anywhere)

**Option A — Render (free, easiest)**
1. Push this folder to a GitHub repo.
2. On render.com, go to New → Web Service and pick the repo.
3. Build command: `npm install` · Start command: `npm start`.
4. Share the `https://your-app.onrender.com` link.
   (On the free tier the server sleeps when no one is using it, so the first open takes about 30s.)

**Option B — Your own EC2 / VPS**
```bash
git clone <repo> && cd ludo-online && npm ci --omit=dev
PORT=3000 pm2 start server/index.js --name ludo
```
Use an nginx reverse proxy with WebSocket upgrade headers:
```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
}
```

**Option C — Docker / Fly.io:** `docker build -t ludo . && docker run -p 3000:3000 ludo`, or run `fly launch`.

## Voice chat on mobile data (important)
Voice is peer-to-peer. On Wi‑Fi it works with the built-in STUN servers. On Jio/Airtel mobile data, phones often can't connect directly, so you need a free **TURN** relay:
1. Make a free account at metered.ca → TURN server, and copy the username and credential.
2. On Render, go to ludo-online → Environment and add:
   - `TURN_URL` = `turn:global.relay.metered.ca:80,turn:global.relay.metered.ca:443,turns:global.relay.metered.ca:443?transport=tcp`
   - `TURN_USERNAME` = your username
   - `TURN_CREDENTIAL` = your credential
3. Save. Render redeploys by itself.

## Android app
See `ludo_app/README.md`. Push to GitHub and the APK appears under **Releases** (direct link: `/releases/latest/download/LudoFriends.apk`).

## Game rules
- 2–4 players. With 2 players the colours sit in opposite corners (Red vs Yellow).
- You need a **6** to bring a token out.
- A **6**, a **cut**, or reaching **home** gives you an extra roll. Three 6s in a row means you lose the turn.
- Landing on an opponent sends their token back home, except on ⭐ safe squares and start squares.
- You need an exact roll to reach home. The game keeps going until the ranking is decided.
- Each turn has a 20s timer, then it plays automatically. If there's only one possible move, it moves automatically.
- Offline players are auto-played. Refreshing the page puts you back in your seat.

## Project structure
```
server/
  index.js              Express + Socket.IO entry, socket events
  rooms/Room.js         lobby, turn timer, bots, reconnect, broadcasting
  rooms/RoomManager.js  room codes + idle cleanup
  rooms/Comms.js        text chat + voice signaling relay + TURN config
  game/LudoGame.js      pure rules engine (server-authoritative)
  game/bot.js           move AI for bots / auto-play
  game/constants.js     track, safe squares, seating
public/
  index.html            screens: home, lobby, game, results
  css/                  base, screens, board, dice
  js/main.js            app wiring + socket handlers
  js/gameController.js  plays server events as animations (queue)
  js/board.js           SVG board, tokens, hop/capture animations
  js/dice.js            3D CSS dice
  js/geometry.js        board coordinates
  js/sound.js           synthesized sound effects + vibration
  js/effects.js         toasts, confetti, emoji reactions
  js/voice.js           WebRTC voice: mic, peer links, mute, speaking meter
  js/ui/*.js            home, lobby, player cards, game-over modal, comms (chat sheet + voice UI)
test/engine.test.js     simulates 450 full games + rule checks
```
