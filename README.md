<div align="center">

<img src="assets/images/nexora-logo.svg" alt="Nexora AI" width="220" />

# TOWNSHIP — The $1.5 Million Challenge

**A free browser town-building game by [Nexora AI](https://shahabk10.github.io/nexora-ai/)**

Empty land. **$1,500,000.** A few minutes on the clock.
Your rival, **Mayor Robo**, gets exactly the same. Who builds the better town?

[![Play on itch.io](https://img.shields.io/badge/Play-itch.io-fa5c5c?style=for-the-badge)](https://teamnexoraai.itch.io/township)
[![Play on the web](https://img.shields.io/badge/Play-Web-0161CD?style=for-the-badge)](https://nexoraailabs.netlify.app/town-builder.html)
[![License](https://img.shields.io/badge/License-All_Rights_Reserved-123c5e?style=for-the-badge)](LICENSE)
[![No build step](https://img.shields.io/badge/Build-None_Needed-2e7d32?style=for-the-badge)](#run-it-locally)

<img src="assets/images/menu-city.svg" alt="TOWNSHIP main menu over the city" width="820" />

</div>

---

## About the game

A practical town wins — not just pretty buildings. Your town needs homes,
jobs and the services a real town runs on: a school, hospital, police and
fire stations, power, water, parks, and roads connecting everything. Citizens
move in, cars drive your roads, and judges score your town out of **1,000**.
Every dollar and every second counts.

## Features

- **Two ways to play** — challenge the computer opponent **Mayor Robo**
  (Easy / Normal / Hard), or play **2-player pass-and-play** on one device.
- **21 building types** — houses, villas, apartments, shops, mall,
  restaurant, office, factory, bank, school, hospital, police station,
  fire station, park, cinema, stadium, community hall, fountain, solar
  plant, water tower and roads.
- **11 × 11 plot grid** with an isometric city view: zoom, rotate and drag.
- **Timed challenge** — 3, 5 or 8 minute rounds on a $1,500,000 budget.
- **Living town** — animated citizens and cars, sound effects, and a
  trophy results screen with a judges' report.
- **Runs anywhere** — phone, tablet or desktop browser. No install,
  no build step, no dependencies.

<div align="center">
<img src="assets/images/mode-hero.svg" alt="TOWNSHIP game modes" width="640" />
</div>

## How to play

1. Pick a mode: **vs Mayor Robo** or **2 Players**, and a time limit.
2. Choose a building category, then tap a plot to build. Roads connect
   your town — buildings away from roads score poorly.
3. Balance homes, jobs and services. A town of only houses (or only
   shops) will not impress the judges.
4. Watch the budget and the clock. When time runs out, your rival builds,
   then the judges score both towns out of 1,000.

Full guide: [docs/how-to-play.md](docs/how-to-play.md)

## Play online

| Platform | Link |
|---|---|
| itch.io | https://teamnexoraai.itch.io/township |
| Nexora AI website | https://nexoraailabs.netlify.app/town-builder.html |

## Run it locally

```bash
git clone https://github.com/shahabk10/township-game.git
cd township-game
# open index.html in any modern browser
```

That is all — plain HTML, CSS and JavaScript. No build step, no packages
to install. (Fonts load from Google Fonts when online; the game still
runs offline with fallback fonts.)

## Tech stack

| Layer | Technology |
|---|---|
| Markup | HTML5 (`index.html`) |
| Styling | CSS3 (`css/style.css`) — responsive, mobile-first |
| Game logic | Vanilla JavaScript (`js/game.js`) — canvas isometric rendering, AI rival, scoring, sound |
| Artwork | WebP/PNG artwork in `assets/images/` (SVG-wrapped) |
| Hosting | itch.io · Netlify · GitHub (source) |

## Project structure

```text
township-game/
├── index.html                  # Game page (markup + screens)
├── css/
│   └── style.css               # All game styling
├── js/
│   └── game.js                 # Game engine: data, AI, scoring, UI
├── assets/
│   └── images/                 # Menu, mode and logo artwork
│       ├── menu-city.svg
│       ├── mode-hero.svg
│       ├── mode-vs-ai.svg
│       ├── mode-two-player.svg
│       ├── advisor.svg
│       └── nexora-logo.svg
├── docs/
│   ├── how-to-play.md          # Player guide
│   ├── screenshots/            # Preview images
│   └── copyright/
│       ├── README.md           # Ownership & evidence record
│       └── township-copyright.pdf
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## Screenshots

Preview artwork lives in [`assets/images/`](assets/images/) and
[`docs/screenshots/`](docs/screenshots/). The main menu and mode-select
artwork above are taken directly from the game.

## About Nexora AI

Nexora AI builds AI chatbots, automation agents, AI-powered websites,
document AI (RAG), AI video and content, and games like this one.

- Website: https://shahabk10.github.io/nexora-ai/
- GitHub: https://github.com/shahabk10

## Copyright & license

Copyright © 2026 **Shahab Ullah Khattak / Nexora AI**. All rights reserved.

TOWNSHIP — The $1.5 Million Challenge, including its code, artwork, name
and game design, is the property of Nexora AI. This repository is published
for playing and viewing only; no part of it may be copied, redistributed,
modified, re-uploaded or used commercially without prior written permission
from Nexora AI. See [LICENSE](LICENSE).

The dated **Copyright & Ownership Declaration** (24 December 2026), with
the publication record and SHA-256 file hashes identifying the original
build, is kept in
[`docs/copyright/township-copyright.pdf`](docs/copyright/township-copyright.pdf)
— see [`docs/copyright/README.md`](docs/copyright/README.md).
