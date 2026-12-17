// Lazily creates the texture for the requested evolution stage.
export function createCrystalTexture(scene, stageKey) {
    const textureKey = `crystal-${stageKey}`;
    if (scene.textures.exists(textureKey)) return;

    const palettes = {
      blue:    { shadow: 0x183d62, main: 0x42b9df, light: 0x9beaff, facet1: 0x2d83bd, facet2: 0x236ba5, facet3: 0x15517f, facet4: 0x56c8e8, sparkle: 0xc4f5ff },
      cyan:    { shadow: 0x07545d, main: 0x20d6cf, light: 0xb5fff8, facet1: 0x12aeb5, facet2: 0x087f91, facet3: 0x07586d, facet4: 0x55f0df, sparkle: 0xe0fffb },
      purple:  { shadow: 0x39215f, main: 0x9866e8, light: 0xe0c5ff, facet1: 0x7543c4, facet2: 0x57319b, facet3: 0x39206e, facet4: 0xb58aff, sparkle: 0xf0e2ff },
      gold:    { shadow: 0x684014, main: 0xf0b936, light: 0xffedaa, facet1: 0xd99520, facet2: 0xb66b16, facet3: 0x78420f, facet4: 0xffd45c, sparkle: 0xfff6d2 },
      crimson: { shadow: 0x641f39, main: 0xe64d76, light: 0xffc0d0, facet1: 0xc52e5c, facet2: 0x9b214b, facet3: 0x64152f, facet4: 0xff7898, sparkle: 0xffe2ea },
    };

    const colors = palettes[stageKey];
    if (!colors) return;

    const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(colors.shadow);
    graphics.fillPoints([
      { x: 64, y: 4 }, { x: 104, y: 35 }, { x: 119, y: 91 },
      { x: 82, y: 151 }, { x: 42, y: 151 }, { x: 9, y: 91 },
      { x: 24, y: 35 },
    ], true);
    graphics.fillStyle(colors.main);
    graphics.fillPoints([
      { x: 64, y: 12 }, { x: 96, y: 39 }, { x: 108, y: 87 },
      { x: 78, y: 140 }, { x: 48, y: 140 }, { x: 20, y: 87 },
      { x: 32, y: 39 },
    ], true);
    graphics.fillStyle(colors.light);
    graphics.fillPoints([{ x: 64, y: 12 }, { x: 64, y: 82 }, { x: 32, y: 39 }], true);
    graphics.fillStyle(colors.facet1);
    graphics.fillPoints([{ x: 64, y: 12 }, { x: 96, y: 39 }, { x: 64, y: 82 }], true);
    graphics.fillStyle(colors.facet2);
    graphics.fillPoints([{ x: 32, y: 39 }, { x: 64, y: 82 }, { x: 20, y: 87 }], true);
    graphics.fillStyle(colors.facet3);
    graphics.fillPoints([{ x: 64, y: 82 }, { x: 108, y: 87 }, { x: 78, y: 140 }], true);
    graphics.fillStyle(colors.facet4);
    graphics.fillPoints([{ x: 64, y: 82 }, { x: 78, y: 140 }, { x: 48, y: 140 }], true);
    graphics.fillStyle(colors.sparkle);
    graphics.fillRect(42, 43, 7, 7);
    graphics.fillRect(35, 57, 5, 5);
    graphics.generateTexture(textureKey, 128, 160);
    graphics.destroy();
  }
