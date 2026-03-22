class Cat extends Phaser.GameObjects.Image {
  constructor(scene, x, y, hero) {
    super(scene, x, y, 'tiles-bottom', 'cat-idle-0');
    scene.add.existing(this);
    this.setDepth(1);

    this.hero        = hero;
    this.maxHealth   = 50;
    this.health      = 50;
    this.alive       = true;
    this.aggro       = false;
    this.speed       = 540;           // px/s (original: 9 px/frame × 60 fps)
    this.aware       = 45 * 4;        // pixel radius (~180px) — matches original
    this.power       = 20;
    this.attackTimeout = 0;           // ms until next attack allowed
    this.frameIdx    = 0;
    this.deathTime   = null;
    this.destroyed   = false;
    this.healthBar   = null;          // Cat has no health bar (matches original)
  }

  damage(dmg) {
    this.health -= dmg;
    this.aware   = 3000;              // alert radius expands when hit
    if (this.health <= 0) this.die();
    else this.scene.sound.play('catdmg');
  }

  die() {
    this.alive     = false;
    this.deathTime = Date.now();
    this.setFrame('cat-dead');
    // Face toward target at moment of death
    const angle = Math.atan2(this.hero.y - this.y, this.hero.x - this.x);
    this.setRotation(angle + Math.PI / 2);
  }

  update(delta) {
    if (this.attackTimeout > 0) this.attackTimeout -= delta;

    if (!this.alive) {
      if (this.deathTime && Date.now() - this.deathTime > 1000) {
        this.destroy();
        this.destroyed = true;
      }
      return;
    }

    // Random idle frame flicker
    if (Math.random() > 0.7) {
      this.frameIdx = Math.random() < 0.5 ? 0 : 1;
    }
    this.setFrame(`cat-idle-${this.frameIdx}`);

    // Rotate toward hero
    const dx    = this.hero.x - this.x;
    const dy    = this.hero.y - this.y;
    const angle = Math.atan2(dy, dx);
    this.setRotation(angle + Math.PI / 2);

    // Chase hero when within awareness range
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < this.aware && dist > 0) {
      this.aggro = true;
      const spd  = this.speed * delta / 1000;
      this.x    += (dx / dist) * spd;
      this.y    += (dy / dist) * spd;
    }
  }
}
