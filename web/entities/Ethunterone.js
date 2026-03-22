class Ethunterone extends Phaser.GameObjects.Image {
  constructor(scene, x, y, hero) {
    super(scene, x, y, 'tiles-bottom', 'hunter-idle-0');
    scene.add.existing(this);
    this.setDepth(1);

    this.hero        = hero;
    this.maxHealth   = 30;
    this.health      = 30;
    this.alive       = true;
    this.speed       = 180;           // px/s (original: 3 px/frame × 60 fps)
    this.aware       = 45 * 8;        // pixel radius (~360px)
    this.power       = 10;
    this.attackTimeout = 0;
    this.frameIdx    = 0;
    this.deathTime   = null;
    this.destroyed   = false;
    this.healthBar   = null;          // assigned by GameScene after construction
  }

  damage(dmg) {
    this.health -= dmg;
    this.aware   = 3000;
    if (this.health <= 0) this.die();
    else this.scene.sound.play('enemyhit');
  }

  die() {
    this.alive     = false;
    this.deathTime = Date.now();
    this.setFrame('hunter-dead');
    const angle = Math.atan2(this.hero.y - this.y, this.hero.x - this.x);
    this.setRotation(angle + Math.PI / 2);
    if (this.healthBar) this.healthBar.update();
  }

  update(delta) {
    if (this.attackTimeout > 0) this.attackTimeout -= delta;

    if (!this.alive) {
      if (this.healthBar) this.healthBar.update();
      if (this.deathTime && Date.now() - this.deathTime > 1000) {
        if (this.healthBar) { this.healthBar.destroy(); this.healthBar = null; }
        this.destroy();
        this.destroyed = true;
      }
      return;
    }

    // Random idle frame flicker (3 frames)
    if (Math.random() > 0.7) {
      this.frameIdx = Math.floor(Math.random() * 3);
    }
    this.setFrame(`hunter-idle-${this.frameIdx}`);

    // Rotate toward hero
    const dx    = this.hero.x - this.x;
    const dy    = this.hero.y - this.y;
    const angle = Math.atan2(dy, dx);
    this.setRotation(angle + Math.PI / 2);

    // Chase hero when within awareness range
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < this.aware && dist > 0) {
      const spd  = this.speed * delta / 1000;
      this.x    += (dx / dist) * spd;
      this.y    += (dy / dist) * spd;
    }

    if (this.healthBar) this.healthBar.update();
  }
}
