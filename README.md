# ❄️ Frost Tower Booth

An original 60-second stacking mini-game designed for an event booth:
one tap, big score, instant restart. Built by **paulllli** for the
Cloud9 x JetBrains "Sky's The Limit" hackathon — **Category 3: Event Mini Game**.

## How to play

1. Open `index.html` in any modern browser (or serve this folder with any static server).
2. Press **Start game**.
3. Tap, click, or press **Space** to drop each moving ice block onto the tower.
4. Land a block perfectly for bonus points and a growing combo.
5. The game ends after 60 seconds, when a block misses, or when the tower gets too thin.
6. Best score and a top-5 booth leaderboard are kept on the device (localStorage).

No installation, no account, no network needed — it runs on a booth tablet,
a laptop, or a phone.

## Tech

- Plain HTML, CSS, and JavaScript (Canvas 2D). No dependencies, no build step.
- JetBrains tool used: none yet. The Cloud9 JetBrains licences were activated
  on 21 December 2026; this line must name the exact tool only after it has
  really been used on this code. Do not submit before updating this line.
- All names, art, and code are original. No third-party game assets or music.

## Files

- `index.html` — page and HUD
- `style.css` — booth-friendly styling, large readable score
- `game.js` — game logic: moving block, trimming, perfect-landing combo,
  60-second timer, falling pieces, snow, local leaderboard

## License

MIT — see `LICENSE`.
