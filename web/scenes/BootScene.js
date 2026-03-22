class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Spritesheets (loaded as plain images; frames added in create)
    this.load.image('tiles-bottom', '../data/img/tiles-bottom.png');
    this.load.image('tiles-top',    '../data/img/tiles-top.png');
    this.load.image('title',        '../data/img/title.png');
    this.load.image('gameover',     '../data/img/gameover.png');

    // Audio
    this.load.audio('gunshot',  ['../data/gunshotshort.wav']);
    this.load.audio('reload',   ['../data/reload.wav']);
    this.load.audio('empty',    ['../data/empty.wav']);
    this.load.audio('hit',      ['../data/hit.wav']);
    this.load.audio('enemyhit', ['../data/enemyhit.wav']);
    this.load.audio('catdmg',   ['../data/catdmg.wav']);
    this.load.audio('swish',    ['../data/swish.wav']);
    this.load.audio('gem',      ['../data/gem.wav']);
    this.load.audio('growl',    ['../data/growl.wav']);
    this.load.audio('gameover', ['../data/gameover.wav']);
    this.load.audio('jungle',   ['../data/jungle.mp3']);
  }

  create() {
    // Register named frames on the tiles-bottom texture.
    // tiles-bottom.png is 1260×315 with 45×45 tiles.
    // Sprites that are 90×90 (cat) span 2 tiles.
    const T = 45;
    const bot = this.textures.get('tiles-bottom');
    const addF = (key, col, row, w = T, h = T) =>
      bot.add(key, 0, col * T, row * T, w, h);

    // Hero poses (all 45×45, column, row from tiles-bottom)
    addF('hero-idle',  0, 4);
    addF('hero-shoot', 0, 6);
    addF('hero-knife', 7, 6);
    addF('hero-dead',  1, 6);

    // Crosshair
    addF('crosshair', 2, 3);

    // Cat (90×90)
    addF('cat-idle-0', 12, 3, 90, 90);
    addF('cat-idle-1', 14, 3, 90, 90);
    addF('cat-dead',   10, 3, 90, 90);

    // Hunter / ethunterone (45×45)
    addF('hunter-idle-0', 5, 6);
    addF('hunter-idle-1', 6, 6);
    addF('hunter-idle-2', 0, 5);
    addF('hunter-dead',   1, 5);

    // Collectibles & HUD icons
    addF('gem',         3, 3);
    addF('bullet-icon', 8, 6);

    this.scene.start('GameScene');
  }
}
