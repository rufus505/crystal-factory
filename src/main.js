import Phaser from 'phaser';
import './style.css';

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.crystals = 0;
  }

  create() {
    const { width, height } = this.scale;

    this.cameras.main.setBackgroundColor('#101827');

    // Subtle pixel-style stars in the background.
    const stars = this.add.graphics();
    stars.fillStyle(0x52647d, 0.65);
    for (let i = 0; i < 48; i += 1) {
      const x = Phaser.Math.Between(28, width - 28);
      const y = Phaser.Math.Between(24, height - 24);
      stars.fillRect(x, y, 2, 2);
    }

    this.add.text(width / 2, 54, 'CRYSTAL STORAGE', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#91a4bd',
      letterSpacing: 3,
    }).setOrigin(0.5);

    this.counter = this.add.text(width / 2, 100, '0', {
      fontFamily: 'monospace',
      fontSize: '48px',
      color: '#f4f7fb',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(width / 2, 137, 'CRYSTALS', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#7f91aa',
      letterSpacing: 4,
    }).setOrigin(0.5);

    this.createCrystalTexture();

    const crystal = this.add.image(width / 2, height / 2 + 18, 'crystal')
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    crystal.on('pointerdown', (pointer) => {
      this.collectCrystal(pointer);
      this.tweens.add({
        targets: crystal,
        scaleX: 0.92,
        scaleY: 0.92,
        duration: 65,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    });

    this.add.text(width / 2, height - 52, 'CLICK TO MINE', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#9bb8d9',
      letterSpacing: 3,
    }).setOrigin(0.5);

    this.add.text(width / 2, height - 25, '1 CLICK  =  1 CRYSTAL', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#64758d',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.input.keyboard?.on('keydown-SPACE', (event) => {
      // Prevent the browser from scrolling the page when Space is used to mine.
      event.preventDefault();
      this.collectCrystal({ x: width / 2, y: height / 2 + 18 });
    });
  }

  createCrystalTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // Pixel-art crystal silhouette.
    g.fillStyle(0x183d62);
    g.fillPoints([
      { x: 64, y: 4 }, { x: 104, y: 35 }, { x: 119, y: 91 },
      { x: 82, y: 151 }, { x: 42, y: 151 }, { x: 9, y: 91 },
      { x: 24, y: 35 },
    ], true);

    g.fillStyle(0x42b9df);
    g.fillPoints([
      { x: 64, y: 12 }, { x: 96, y: 39 }, { x: 108, y: 87 },
      { x: 78, y: 140 }, { x: 48, y: 140 }, { x: 20, y: 87 },
      { x: 32, y: 39 },
    ], true);

    g.fillStyle(0x9beaff);
    g.fillPoints([
      { x: 64, y: 12 }, { x: 64, y: 82 }, { x: 32, y: 39 },
    ], true);

    g.fillStyle(0x2d83bd);
    g.fillPoints([
      { x: 64, y: 12 }, { x: 96, y: 39 }, { x: 64, y: 82 },
    ], true);

    g.fillStyle(0x236ba5);
    g.fillPoints([
      { x: 32, y: 39 }, { x: 64, y: 82 }, { x: 20, y: 87 },
    ], true);

    g.fillStyle(0x15517f);
    g.fillPoints([
      { x: 64, y: 82 }, { x: 108, y: 87 }, { x: 78, y: 140 },
    ], true);

    g.fillStyle(0x56c8e8);
    g.fillPoints([
      { x: 64, y: 82 }, { x: 78, y: 140 }, { x: 48, y: 140 },
    ], true);

    g.fillStyle(0xc4f5ff);
    g.fillRect(42, 43, 7, 7);
    g.fillRect(35, 57, 5, 5);

    g.generateTexture('crystal', 128, 160);
    g.destroy();
  }

  collectCrystal(pointer) {
    this.crystals += 1;
    this.counter.setText(String(this.crystals));

    const popup = this.add.text(pointer.x, pointer.y - 18, '+1', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#b8f2ff',
      fontStyle: 'bold',
      stroke: '#101827',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: popup,
      y: popup.y - 42,
      alpha: 0,
      duration: 550,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: 800,
  height: 520,
  backgroundColor: '#101827',
  pixelArt: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 800,
    height: 520,
  },
  scene: [GameScene],
});

window.addEventListener('beforeunload', () => game.destroy(true));
