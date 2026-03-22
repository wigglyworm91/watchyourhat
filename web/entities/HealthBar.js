// World-space health bar rendered above an enemy using Phaser Graphics.
// For enemies only (not hero — the hero's HUD bar is drawn directly in GameScene).
class HealthBar {
  constructor(scene, target) {
    this.target   = target;
    this.graphics = scene.add.graphics().setDepth(1.5);
  }

  update() {
    this.graphics.clear();
    const t = this.target;
    if (!t.active) return;

    const perc = Math.max(0, t.health / t.maxHealth);
    const hw   = t.displayWidth  / 2;
    const hh   = t.displayHeight / 2;
    const x    = t.x - hw;
    const y    = t.y - hh - 12;
    const w    = t.displayWidth;
    const h    = 6;

    this.graphics.fillStyle(0x000000);
    this.graphics.fillRect(x - 1, y - 1, w + 2, h + 2);
    this.graphics.fillStyle(0xff0000);
    this.graphics.fillRect(x, y, w, h);
    this.graphics.fillStyle(0x00ff00);
    this.graphics.fillRect(x, y, w * perc, h);
  }

  destroy() {
    if (this.graphics && this.graphics.active) {
      this.graphics.destroy();
    }
  }
}
