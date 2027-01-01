# CRYSTAL FACTORY

A pixel-art incremental clicker game built with **Phaser 3**, **JavaScript**, and **Vite**.

Collect crystals, automate production, upgrade your equipment, and watch your crystal evolve as your factory grows.

<p align="center">
  <a href="https://crystal-factory.vercel.app/"><strong>▶ Play CRYSTAL FACTORY</strong></a>
  ·
  <a href="https://github.com/rufus505/crystal-factory"><strong>Source Code</strong></a>
</p>

## Overview

**CRYSTAL FACTORY** is a browser-based incremental game. Start by mining crystals manually, then invest your resources in Auto Miners and upgrades. Your progress is saved locally, and your factory can continue producing crystals while you are away.

## Features

- **Manual mining** — Click or tap the crystal, or press `Space`, to collect resources.
- **Automated production** — Purchase Auto Miners and upgrade them to generate crystals over time.
- **Facilities and upgrades** — Expand production and improve the amount gained from each click.
- **Save system** — Automatically save and restore progress using browser local storage, with structural validation, a lightweight corruption checksum, and a previous-save backup.
- **Offline rewards** — Receive production accumulated while away, based on the saved production rate. Offline rewards are capped at 12 hours and must be collected.
- **Discord cloud save** — Link a Discord account to access the same cloud save across supported devices. Offline rewards remain available when using the linked account.
- **3D crystal model** — A faceted blue fantasy crystal cluster rendered with Three.js, featuring smooth continuous rotation, mining feedback, and stage-based color evolution. The original Phaser crystal remains as a fallback when WebGL is unavailable.
- **Sound and visual effects** — Optional synthesized sound effects, an original crystal-like ambient BGM, crystal animation, and mining particles.
- **Statistics** — Review mining, production, purchase, upgrade, and play-time statistics.
- **Japanese / English** — Switch languages; the selected language is remembered.
- **Crystal evolution** — The crystal changes appearance as lifetime crystals earned reach new milestones.
- **Achievement badges** — Unlock five collectible badges by reaching lifetime crystal milestones; locked badges appear as dark silhouettes.
- **World Champion badge** — A live, exclusive badge for the current global #1 player. It is removed automatically when another player takes first place.
- **Online leaderboard** — Join with a guest profile, submit lifetime crystals earned, and compare your position with other players.
- **Prestige system** — The prestige menu unlocks after earning 50,000 lifetime crystals. Reset selected factory progress in exchange for permanent progression, while carrying over remaining crystals.
- **Guided tutorial** — A first-play walkthrough uses visual arrows to guide players through the core actions.
- **Permanent skill tree UI** — A hybrid branching tree with selectable skills and a separate details panel.
- **Permanent skill tree** — Spend prestige points on lasting bonuses to manual mining and automated production.
- **Collectible crystal avatars** — Purchase preset crystal icons from the Mission Shop with mission points, then equip or switch between owned icons at any time. No custom image uploads are required.

## Crystal Evolution

The crystal evolves according to **total crystals earned over the lifetime of the save**, not the current balance. Spending crystals therefore never reverses evolution.

| Stage | Lifetime crystals earned |
| --- | ---: |
| Blue | 0 |
| Cyan | 100 |
| Purple | 500 |
| Gold | 2,000 |
| Crimson | 10,000 |

## Balance and Progression

The economy is tuned to keep the first upgrades within reach while making later expansion progressively more deliberate:

| Purchase | Starting cost | Cost growth |
| --- | ---: | ---: |
| Auto Miner | 12 | ×1.38 per owned miner |
| Pickaxe Upgrade | 20 | ×1.75 per level |
| Auto Miner Upgrade | 40 | ×1.65 per level |

Each Auto Miner produces 1 crystal per second. Each Auto Miner Upgrade adds 1 crystal per second to every owned miner, while each Pickaxe Upgrade adds 1 crystal per manual click. Shop cards preview the next upgrade effect, and displayed costs are capped safely at the maximum supported integer.

## Prestige and Permanent Skills

The prestige menu unlocks after earning 50,000 lifetime crystals. Once unlocked, prestige becomes available when the required crystal balance is reached. Each prestige resets selected factory upgrades and facilities, grants one prestige point, and preserves permanent prestige upgrades, lifetime statistics, badges, and any crystals remaining after the requirement is deducted. The remaining crystal balance carries over instead of being cleared.

| Prestige | Required crystals |
| ---: | ---: |
| 1st | 50,000,000 |
| 2nd | 100,000,000 |
| 3rd | 250,000,000 |
| 4th | 300,000,000 |
| 5th onward | Increase by 50,000,000 each time (350,000,000; 400,000,000; 450,000,000; …) |

Prestige points unlock permanent bonuses in the skill tree: Resonance improves both click and automated production, Precision further improves click production, Automation further improves miner production, and Singularity boosts both again. Prerequisites and point costs are shown in the in-game skill tree.

## Controls

| Input | Action |
| --- | --- |
| Mouse click / touch | Mine crystals |
| `Space` | Mine crystals |
| Click a shop item | Purchase a facility or upgrade |
| Language button | Switch between Japanese and English |
| Sound button | Toggle sound effects |
| Settings → BGM | Toggle ambient music and adjust its volume |
| Statistics button | Open the statistics panel |
| `Esc` | Close the statistics panel |

## Technology Stack

- **Phaser 3** — 2D game framework and gameplay input
- **Three.js** — 3D crystal rendering and animation
- **JavaScript (ES modules)** — Game logic
- **Vite** — Development server and production build
- **HTML / CSS** — Page structure and interface
- **Web Audio API** — Synthesized sound effects and procedural ambient BGM
- **localStorage** — Local save data, preferences, and guest profile
- **Supabase** — Online leaderboard data and server-side score updates

## Run Locally

### Requirements

- Node.js 20.19+ or 22.12+
- npm

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite.

### Create a production build

```bash
npm run build
```

### Run tests

```bash
npm test
```

### Preview the production build

```bash
npm run preview
```

## Save Data Migration

Older saves are migrated automatically. Each previously owned Crystal Drill is converted into five Auto Miners, consolidating the facility while carrying over its base production contribution. The save format is upgraded automatically when the game is saved.

## Save Data and Privacy

Game progress and preferences are stored in the browser's `localStorage` on the device being used. The save system validates numeric ranges and save structure, checks a lightweight checksum on the current save, and keeps the previous save as a recovery backup. If the current save is unreadable or fails validation, the game attempts to restore the backup. Players can link a Discord account to use cloud saves across devices; signing in with the linked Discord account provides access to the same cloud save. Offline rewards are calculated from the saved production rate and are capped at 12 hours. The optional online leaderboard stores a randomly generated guest ID, display name, and lifetime crystal total in Supabase. The guest profile is kept in local storage; clearing site data or switching browsers/devices creates a different guest profile. Guest profiles are not verified accounts. The leaderboard endpoint validates request data, limits JSON payloads to 8 KiB, and applies best-effort per-guest request throttling (30 score syncs and 60 leaderboard reads per minute per running Edge Function instance). This in-memory throttle is not shared across serverless instances and is not a durable abuse-prevention boundary. Because browser storage and client-side code are controlled by the player, leaderboard scores can still be manipulated and should not be treated as proof of achievement.

## Development Status

The initial eight development phases are complete:

1. Game basics
2. Automatic mining
3. Save and load
4. Facilities and upgrades
5. Offline progress
6. Sound, animation, statistics, and localization
7. Crystal evolution
8. Achievement badges
9. Online leaderboard
10. Live World Champion badge
11. Three.js 3D crystal model

The game is playable in the browser. Future improvements may expand the factory systems, progression, and overall game experience.

## Links

- **Play:** https://crystal-factory.vercel.app/
- **Repository:** https://github.com/rufus505/crystal-factory

---

# CRYSTAL FACTORY（日本語）

Phaser 3・JavaScript・Viteで制作した、ピクセルアートのクリッカーゲームです。

クリスタルを採掘し、施設を増設して生産を自動化しながら、工場を発展させていきます。

## ゲーム概要

最初はクリスタルをクリックして手動で採掘します。集めたクリスタルを使って自動採掘機を購入・強化し、生産力を高めていきます。プレイデータはブラウザ内に保存され、離れている間にも一定時間分の報酬を獲得できます。

## 主な機能

- **手動採掘** — クリスタルをクリック・タップ、または `Space` キーで採掘
- **自動生産** — 自動採掘機による資源生産。強化によって生産力を高められます。
- **施設・アップグレード** — 生産施設の購入や採掘能力の強化
- **自動セーブ** — ブラウザのLocal Storageに進行状況を保存。データ検証・破損検知用チェックサム・直前のバックアップを備え、破損時はバックアップからの復元を試みます。
- **オフライン報酬** — 最後に保存された生産量をもとに、最大12時間分の報酬を計算
- **Discordアカウント連携・クラウドセーブ** — Discordアカウントを連携すると、別の端末からも同じクラウドセーブを利用できます。連携済みアカウントでログインした場合も、オフライン報酬を受け取れます。
- **サウンド・アニメーション** — 幻想的なアンビエントBGM、効果音の切り替え、結晶のアニメーション、採掘エフェクト
- **統計画面** — 採掘回数、獲得数、購入数、プレイ時間などを確認
- **日本語・英語対応** — 表示言語を切り替え、設定を保存
- **3Dクリスタル** — Three.jsで描画した多面体の青いファンタジー鉱石。自然な連続回転、採掘時の反応、進化段階に応じた色の変化に対応。WebGLが利用できない環境では従来のPhaser製クリスタルにフォールバック。
- **クリスタル進化** — 累計獲得数に応じてクリスタルの色と外観が変化
- **バッジコレクション** — 累計獲得数に応じて5種類のバッジを獲得。未獲得バッジは黒いシルエットで表示。
- **世界王者バッジ** — 世界ランキング1位のプレイヤーだけに付与され、順位が変わると自動的に解除。
- **オンラインランキング** — ゲストプロフィールで参加し、累計獲得クリスタル数と自分の順位を確認。
- **転生システム** — 累計50,000クリスタル獲得後に転生メニューが解放。一部の工場進行をリセットして永続的な成長要素を獲得し、必要数を差し引いた残りのクリスタルは引き継ぎます。
- **ガイド付きチュートリアル** — 初回プレイ時に矢印で基本操作を順番に案内します。
- **永続強化スキルツリー** — 転生ポイントを使い、手動採掘や自動生産を恒久的に強化。
- **クリスタルアイコン** — ミッションポイントを使ってミッションショップで用意されたクリスタルアイコンを購入できます。購入済みのアイコンはショップからいつでも装備・変更できます。

## クリスタルの進化

進化条件は現在の所持数ではなく、セーブデータ内の**累計獲得クリスタル数**です。クリスタルを消費しても進化段階は戻りません。

| 段階 | 累計獲得数 |
| --- | ---: |
| Blue | 0 |
| Cyan | 100 |
| Purple | 500 |
| Gold | 2,000 |
| Crimson | 10,000 |

## ゲームバランス・成長曲線

序盤は最初の強化を購入しやすくし、進行するほど工場の拡張に計画性が必要になるよう、購入価格の上昇率を調整しています。

| 購入項目 | 初期価格 | 価格の上昇率 |
| --- | ---: | ---: |
| 自動採掘機 | 12 | 所持台数ごとに ×1.38 |
| ツルハシ強化 | 20 | レベルごとに ×1.75 |
| 採掘機強化 | 40 | レベルごとに ×1.65 |

自動採掘機1台は毎秒1個を生産します。採掘機強化は全自動採掘機の生産量を1台あたり毎秒1個増加させ、ツルハシ強化は手動採掘の獲得量を1クリックあたり1個増加させます。ショップには次の強化後の効果を表示し、価格が安全に扱える整数の上限を超えないようにしています。

## 転生と永続強化

累計獲得クリスタル数が50,000個に達すると転生メニューが解放されます。メニュー解放後、必要なクリスタル数に到達すると転生できます。転生すると施設や一部の強化はリセットされますが、転生ポイントを1ポイント獲得し、永続強化・累計統計・バッジなどは保持されます。必要数を差し引いた余りのクリスタルも次の周回へ引き継がれます。

| 転生回数 | 必要クリスタル数 |
| ---: | ---: |
| 1回目 | 5,000万個 |
| 2回目 | 1億個 |
| 3回目 | 2億5,000万個 |
| 4回目 | 3億個 |
| 5回目以降 | 前回から5,000万個ずつ増加（3億5,000万個、4億個、4億5,000万個……） |

転生ポイントはスキルツリーで使用します。「共鳴」はクリック・自動生産の両方、「精密採掘」はクリック、「自動化」は自動生産、「特異点」は両方をさらに強化します。各スキルには取得条件と必要ポイントがあります。

## 操作方法

| 操作 | 内容 |
| --- | --- |
| マウスクリック / タップ | クリスタルを採掘 |
| `Space` キー | クリスタルを採掘 |
| ショップ項目をクリック | 施設・アップグレードを購入 |
| Languageボタン | 日本語・英語を切り替え |
| Soundボタン | 効果音のON/OFF |
| 設定 → BGM | BGMのON/OFF・音量調整 |
| Statisticsボタン | 統計画面を開く |
| `Esc` キー | 統計画面を閉じる |

## 使用技術

- **Phaser 3** — 2Dゲームフレームワーク・ゲーム操作
- **Three.js** — 3Dクリスタルの描画・アニメーション
- **JavaScript（ES Modules）** — ゲームロジック
- **Vite** — 開発サーバー・ビルド
- **HTML / CSS** — ページ構造・UI
- **Web Audio API** — 効果音・アンビエントBGMの生成
- **localStorage** — セーブデータ・設定・ゲストプロフィールの保存
- **Supabase** — オンラインランキング・サーバー側のスコア更新

## ローカルでの起動方法

### 必要な環境

- Node.js 20.19+ または 22.12+
- npm

### 依存関係をインストール

```bash
npm install
```

### 開発サーバーを起動

```bash
npm run dev
```

Viteが表示するローカルURLをブラウザで開いてください。

### 本番用ビルド

```bash
npm run build
```

### ビルド結果のプレビュー

```bash
npm run preview
```

## セーブデータの移行

旧バージョンのセーブデータは自動的に移行されます。以前に所持していたクリスタルドリル1台は自動採掘機5台に変換され、施設を統合しながら基本生産力を引き継ぎます。ゲームの保存時に新しいセーブ形式へ更新されます。

## セーブデータについて

ゲームの進行状況と設定は、利用中の端末・ブラウザの `localStorage` に保存されます。セーブデータは数値範囲と構造を検証し、現在のデータには破損検知用の簡易チェックサムを付け、直前のセーブをバックアップとして保持します。現在のデータが読み込めない、または検証に失敗した場合は、バックアップからの復元を試みます。Discordアカウントを連携するとクラウドセーブを利用でき、連携済みのDiscordアカウントでログインすることで別の端末からも同じセーブデータにアクセスできます。オフライン報酬は保存された生産量をもとに計算され、最大12時間分まで受け取れます。オンラインランキングでは、ランダムに発行したゲストID、表示名、累計獲得数をSupabaseに保存します。ゲストプロフィールはLocal Storageに保存されるため、サイトデータの削除や別端末・ブラウザへの変更で別のプロフィールになります。ゲストプロフィールは本人確認済みアカウントではありません。ランキングAPIでは入力値を検証し、JSON本文を8 KiB以下に制限し、Edge Functionの各実行インスタンス内でゲストごとに暫定的なリクエスト頻度制限（スコア同期は1分間に30回、ランキング取得は1分間に60回）を行います。この制限情報はサーバーレスの実行インスタンス間で共有されず、永続的な不正対策ではありません。ブラウザの保存領域とクライアント側コードはプレイヤーが操作できるため、ランキングスコアは引き続き改変可能であり、実績の証明として扱わないでください。

## 開発状況

初期開発の8つのPhaseを完了しています。

1. ゲームの基本機能
2. 自動採掘
3. セーブ・ロード
4. 施設・アップグレード
5. オフライン報酬
6. 効果音・アニメーション・統計・多言語対応
7. クリスタルの進化
8. バッジコレクション
9. オンラインランキング
10. 世界王者バッジ
11. Three.jsによる3Dクリスタル

現在はブラウザ上でプレイできます。今後は工場システムや成長要素、ゲーム体験の拡張を検討しています。

## Links

- **プレイ:** https://crystal-factory.vercel.app/
- **GitHub:** https://github.com/rufus505/crystal-factory
