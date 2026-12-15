# CRYSTAL FACTORY

A small pixel-art clicker game built with Phaser 3.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Getting started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Phase 1 — Game Basics

- Phaser 3 and Vite setup
- Display the game screen and a pixel-style crystal
- Click or tap the crystal to gain one crystal resource
- Press Space to mine

## Phase 2 — Auto Mining

- Purchase Auto Miners with collected crystals
- Each Auto Miner produces one crystal per second
- Buy additional Auto Miners; each purchase increases the next price
- View the owned facility count and production rate

## Phase 3 — Save System

- Automatically load the latest game progress when the game starts
- Save crystal resources and owned Auto Miners in browser local storage
- Automatically save after mining, purchases, and passive production
- Run periodic auto-saves and save again when the page is closed
- Saves are stored in the current browser on the current device

## Phase 4 — Facilities and Upgrades

- Purchase Crystal Drills; each drill produces 5 crystals per second
- Upgrade the pickaxe to gain more crystals per manual click
- Upgrade Auto Miners to increase each miner's production by 1 crystal per second
- Purchase costs increase with each facility or upgrade level
- Save all Phase 4 progress and remain compatible with Phase 3 saves

## Controls

- Mouse click / touch: mine crystals
- Space: mine crystals
- Click a shop panel: purchase a facility or upgrade when you have enough crystals

## Phase 5 — Offline Progress

- Record the last saved play time and the factory's production rate
- Calculate offline time when the game is reopened
- Grant offline crystals using the production rate saved when the player last played
- Cap offline rewards at 24 hours
- Show a reward screen and grant crystals only when the player collects them
- Keep Phase 3 and Phase 4 save data compatible


## Phase 6 — Game Polish

- Add synthesized sound effects for mining, purchases, upgrades, and offline reward collection
- Add crystal idle motion, click feedback, and particle effects
- Track gameplay statistics, including manual mines, crystals earned, purchases, upgrades, and play time
- Open a statistics panel from the game toolbar
- Switch between Japanese and English; remember the selected language
- Toggle sound effects on or off; remember the setting
- Upgrade the save format while keeping Phase 1–5 saves compatible


## Phase 7 — Crystal Evolution

- Evolve the crystal's color based on lifetime crystals earned, even after resources are spent
- Progress through Blue (0), Cyan (100), Purple (500), Gold (2,000), and Crimson (10,000)
- Play a short visual and sound effect when a new evolution stage is reached
- Display the current stage and next milestone in Japanese or English
- Include the current evolution stage in the statistics panel
