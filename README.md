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

## Controls

- Mouse click / touch: mine one crystal
- Space: mine one crystal
- Click the Auto Miner panel: purchase a facility when you have enough crystals

## Phase 3 — Save System

- Automatically load the latest game progress when the game starts
- Save crystal resources and owned Auto Miners in browser local storage
- Automatically save after manual mining and facility purchases
- Run periodic auto-saves and save again when the page is closed
- Show whether local saving is available
- Saves are stored in the current browser on the current device
