class Hero extends Phaser.GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'tiles-bottom', 'hero-idle');
    scene.add.existing(this);
    this.setDepth(1);

    this.speed      = 200;   // px/s
    this.maxHealth  = 100;
    this.health     = 100;
    this.alive      = true;
    this.ammo       = 15;
    this.CLIP       = 15;
    this.RELOAD_TIME = 2000; // ms

    this.facingAngle  = 0;   // radians, used by GameScene.shoot()
    this.shootTimeout = -1;
    this.slashTimeout = -1;
    this.reloadTimeout = -1;
  }

  // Called every frame with the current pointer so the sprite rotates toward the mouse.
  // pointer: Phaser.Input.Pointer (screen-space coords).
  face(pointer) {
    // Hero is always at screen center because the camera follows it.
    const angle = Math.atan2(
      pointer.y - Config.SCREEN_HEIGHT / 2,
      pointer.x - Config.SCREEN_WIDTH  / 2
    );
    this.facingAngle = angle;

    let frame;
    if (!this.alive)              frame = 'hero-dead';
    else if (this.slashTimeout > 0) frame = 'hero-knife';
    else if (this.shootTimeout > 0) frame = 'hero-shoot';
    else                            frame = 'hero-idle';

    this.setFrame(frame);
    // Sprite is drawn facing up; add π/2 to rotate to the right-pointing angle.
    this.setRotation(angle + Math.PI / 2);
  }

  onShoot() {
    this.shootTimeout = 500;
    this.ammo--;
  }

  startReload() {
    if (this.reloadTimeout <= 0) {
      this.reloadTimeout = this.RELOAD_TIME;
    }
  }

  onSlash() {
    this.slashTimeout = 200;
  }

  damage(amount) {
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) this.alive = false;
  }

  update(delta) {
    if (this.shootTimeout > 0)  this.shootTimeout  -= delta;
    if (this.slashTimeout > 0)  this.slashTimeout  -= delta;
    if (this.reloadTimeout > 0) {
      this.reloadTimeout -= delta;
      if (this.reloadTimeout <= 0) this.ammo = this.CLIP;
    }
  }
}
