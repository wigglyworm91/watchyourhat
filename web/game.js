// Prevent right-click context menu on the canvas only
document.getElementById('game-container').addEventListener('contextmenu', e => e.preventDefault());

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game-container',
  width:  Config.SCREEN_WIDTH,
  height: Config.SCREEN_HEIGHT,
  backgroundColor: '#2c7113',
  scene: [BootScene, GameScene],
  input: {
    mouse: { preventDefaultWheel: false },
  },
});
