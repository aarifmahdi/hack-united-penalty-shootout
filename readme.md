# PENALTY — Hack United Submission

A console-styled penalty shootout built for the **Sports** track.

## The idea
Pick a team — France, Spain, Argentina, or Norway. Argentina fans face off
against France; everyone else faces Argentina. Take 5 penalties, pick a
direction (left / straight / right), and try to beat the keeper — who
reacts randomly, so no pattern to learn, every match plays differently.
If it's tied after 5, it goes to sudden death, just like a real shootout.

## Why it's built this way
- **No frameworks, no build step.** Pure HTML/CSS/JS so it loads instantly
  and runs anywhere, including directly off GitHub Pages.
- **Random keeper AI** on purpose, not a placeholder — a pattern-learnable
  keeper would make the game solvable after a few tries.
- **Opponent accuracy modeled at ~72%**, roughly matching real-world penalty
  conversion rates, so the CPU side feels fair rather than arbitrary.

## Run it
Just open `index.html` in a browser — no install needed. Or serve it locally:
```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Project structure
```
index.html    — markup / screens (select, game, result)
style.css     — monochrome console look, single green accent
script.js     — game state + logic, plain vanilla JS
assets/       — reserved for sound effects (see below)
```

## What's next (stretch goals, not yet built)
- Sound design: rising crowd tension before each kick, goal roar, save groan
- Live/upcoming World Cup match ticker at the top of the game screen
- Special "taunt" celebration animation when Argentina's keeper saves a shot
- Difficulty tiers via adjustable opponent accuracy