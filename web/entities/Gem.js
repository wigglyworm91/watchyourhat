class Gem extends Phaser.GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'tiles-bottom', 'gem');
    scene.add.existing(this);
    this.setDepth(1);
  }
}
