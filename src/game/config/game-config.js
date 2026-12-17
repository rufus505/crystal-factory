export function createGameConfig(Phaser, GameScene) {
  return {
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
  };
}
