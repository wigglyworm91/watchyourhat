class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    // ── State ──────────────────────────────────────────────────
    this.gameStarted = false;
    this.isGameOver  = false;
    this.seeds       = {};          // blockKey → integer seed
    this.loadedBlocks = new Set();  // Set of "bx,by" strings
    this.blockTiles  = {};          // blockKey → { bg: Image[], fg: Image[] }
    this.spawnedBlocks = new Set(); // blocks that have already had enemies placed
    this.enemies     = [];
    this.gems        = [];
    this.gemCount    = 0;
    this.mouseLeft   = false;
    this.lastShot    = -Infinity;
    this.lastBlockUpdate = -Infinity;

    // ── Hero ───────────────────────────────────────────────────
    // Start in the middle of block (0,0)
    this.hero = new Hero(this, Config.PIXELS_PER_BLOCK / 2, Config.PIXELS_PER_BLOCK / 2);

    // ── Camera ────────────────────────────────────────────────
    this.cameras.main.startFollow(this.hero, true);

    // ── Input ─────────────────────────────────────────────────
    this.cursors = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
    });

    // Hide system cursor; we draw our own crosshair
    this.input.setDefaultCursor('none');

    this.input.on('pointerdown', (pointer) => {
      if (!this.gameStarted) { this.startGame(); return; }
      if (pointer.rightButtonDown()) this.slash();
      if (pointer.leftButtonDown())  this.mouseLeft = true;
    });
    this.input.on('pointerup', (pointer) => {
      if (pointer.button === 0) this.mouseLeft = false;
    });
    this.input.keyboard.on('keydown', (e) => {
      if (!this.gameStarted) { this.startGame(); return; }
      if (e.key === 'r' || e.key === 'R') {
        if (this.hero.alive && this.hero.ammo < this.hero.CLIP && this.hero.reloadTimeout <= 0) {
          this.hero.startReload();
          this.sound.play('reload');
        }
      }
      //if (e.key === 'i' || e.key === 'I') {
      //  this.invincible = !this.invincible;
      //}
      //if (e.key === 'p' || e.key === 'P') {
      //  this.worldPaused = !this.worldPaused;
      //}
    });

    this.invincible  = false;
    this.worldPaused = false;

    // ── Bullet tracer line (world-space Graphics) ─────────────
    this.bulletLine = this.add.graphics().setDepth(3);

    // ── HUD (fixed to camera via setScrollFactor(0)) ──────────
    const SW = Config.SCREEN_WIDTH;
    const SH = Config.SCREEN_HEIGHT;

    // Hero HP bar
    this.heroHPBar = this.add.graphics().setScrollFactor(0).setDepth(9);

    // Gem icon + counter
    this.gemIcon = this.add.image(22, SH - 90, 'tiles-bottom', 'gem')
      .setScrollFactor(0).setDepth(9).setVisible(false);
    this.gemText = this.add.text(50, SH - 103, '0', {
      color: '#ff0000', fontSize: '20px', fontFamily: 'monospace',
    }).setScrollFactor(0).setDepth(9).setVisible(false);

    // Ammo icon + counter
    this.bulletIcon = this.add.image(22, SH - 45, 'tiles-bottom', 'bullet-icon')
      .setScrollFactor(0).setDepth(9).setVisible(false);
    this.ammoText = this.add.text(50, SH - 58, '15', {
      color: '#ff0000', fontSize: '20px', fontFamily: 'monospace',
    }).setScrollFactor(0).setDepth(9).setVisible(false);

    // FPS counter (top-left)
    this.fpsText = this.add.text(5, 5, '', {
      color: '#ffffff', fontSize: '13px', fontFamily: 'monospace',
    }).setScrollFactor(0).setDepth(9);

    // Invincibility indicator (top-right)
    this.invincibleText = this.add.text(SW - 10, 5, 'INVINCIBLE', {
      color: '#ffff00', fontSize: '13px', fontFamily: 'monospace',
    }).setOrigin(1, 0).setScrollFactor(0).setDepth(9).setVisible(false);

    // Pause indicator (top-right, below invincible)
    this.pausedText = this.add.text(SW - 10, 20, 'PAUSED', {
      color: '#00ffff', fontSize: '13px', fontFamily: 'monospace',
    }).setOrigin(1, 0).setScrollFactor(0).setDepth(9).setVisible(false);

    // ── Crosshair ─────────────────────────────────────────────
    this.crosshair = this.add.image(SW / 2, SH / 2, 'tiles-bottom', 'crosshair')
      .setScrollFactor(0).setDepth(11);
    this.input.on('pointermove', (p) => this.crosshair.setPosition(p.x, p.y));

    // ── Title screen ──────────────────────────────────────────
    this.titleImage = this.add.image(SW / 2, SH / 2, 'title')
      .setScrollFactor(0).setDepth(10);
  }

  // ── Start game ──────────────────────────────────────────────
  startGame() {
    if (this.gameStarted) return;
    this.gameStarted = true;

    // Show HUD
    this.gemIcon.setVisible(true);
    this.gemText.setVisible(true);
    this.bulletIcon.setVisible(true);
    this.ammoText.setVisible(true);

    // Fade title out quickly
    this.tweens.add({
      targets: this.titleImage,
      alpha: 0,
      duration: 500,
      onComplete: () => this.titleImage.destroy(),
    });

    // Load initial 3×3 blocks
    this.updateBlocks(0);

    // Spawn immunity: no contact damage for the first 3 seconds
    this.spawnImmunityUntil = this.time.now + 3000;

    // Background music
    this.sound.play('jungle', { loop: true, volume: 0.5 });
  }

  // ── Main update loop ─────────────────────────────────────────
  update(time, delta) {
    // Always update crosshair position
    const ptr = this.input.activePointer;
    this.crosshair.setPosition(ptr.x, ptr.y);

    // FPS display
    this.fpsText.setText((1000 / delta).toFixed(1) + ' fps');

    if (!this.gameStarted || this.isGameOver) return;

    const hero = this.hero;

    // ── Clear bullet tracer from last frame ──────────────────
    this.bulletLine.clear();

    // ── Movement ─────────────────────────────────────────────
    if (hero.alive) {
      const spd = hero.speed * delta / 1000;
      if (this.cursors.left.isDown)  hero.x -= spd;
      if (this.cursors.right.isDown) hero.x += spd;
      if (this.cursors.up.isDown)    hero.y -= spd;
      if (this.cursors.down.isDown)  hero.y += spd;
    }

    // Hero faces the mouse cursor
    hero.face(ptr);
    hero.update(delta);

    // ── Shooting (held left-click, 500 ms cooldown) ──────────
    if (this.mouseLeft && time - this.lastShot > 500) {
      this.shoot();
      this.lastShot = time;
    }

    // ── Enemy updates ─────────────────────────────────────────
    if (!this.worldPaused) {
      for (const e of this.enemies) e.update(delta);
      this.enemies = this.enemies.filter(e => !e.destroyed);
    }

    // ── Gem collection ────────────────────────────────────────
    for (const gem of this.gems) {
      if (!gem.active) continue;
      const dx = hero.x - gem.x;
      const dy = hero.y - gem.y;
      if (Math.sqrt(dx * dx + dy * dy) < 28) {
        this.sound.play('gem');
        gem.destroy();
        this.gemCount++;
        this.gemText.setText(String(this.gemCount));
      }
    }
    this.gems = this.gems.filter(g => g.active);

    // ── Enemy contact damage ──────────────────────────────────
    if (hero.alive && !this.invincible && !this.worldPaused && this.time.now > this.spawnImmunityUntil) {
      for (const e of this.enemies) {
        if (!e.alive || e.attackTimeout > 0) continue;
        const dx = Math.abs(hero.x - e.x);
        const dy = Math.abs(hero.y - e.y);
        const hw = e.displayWidth  / 2 + 22;
        const hh = e.displayHeight / 2 + 22;
        if (dx < hw && dy < hh) {
          hero.damage(e.power);
          this.sound.play('hit');
          e.attackTimeout = 1000;
          if (!hero.alive) this.handleGameOver();
        }
      }
    }

    // ── Block loading (every 2 s) ─────────────────────────────
    if (time - this.lastBlockUpdate > 2000) {
      this.updateBlocks(time);
      this.lastBlockUpdate = time;
    }

    // ── HUD updates ───────────────────────────────────────────
    this.ammoText.setText(hero.reloadTimeout > 0 ? 'Reloading...' : String(hero.ammo));
    this.invincibleText.setVisible(this.invincible);
    this.pausedText.setVisible(false); // this.worldPaused;
    this.drawHeroHP();
  }

  // ── Hero HP bar (drawn into fixed HUD graphics) ──────────────
  drawHeroHP() {
    const perc = Math.max(0, this.hero.health / this.hero.maxHealth);
    const x = 5, y = 25, w = 200, h = 16;
    this.heroHPBar.clear();
    this.heroHPBar.fillStyle(0x000000);
    this.heroHPBar.fillRect(x - 1, y - 1, w + 2, h + 2);
    this.heroHPBar.fillStyle(0xff0000);
    this.heroHPBar.fillRect(x, y, w, h);
    this.heroHPBar.fillStyle(0x00ff00);
    this.heroHPBar.fillRect(x, y, w * perc, h);
  }

  // ── Game over ────────────────────────────────────────────────
  handleGameOver() {
    this.isGameOver = true;
    this.mouseLeft  = false;
    this.sound.stopAll();
    this.sound.play('gameover', { loop: true });
    this.add.image(Config.SCREEN_WIDTH / 2, Config.SCREEN_HEIGHT / 2, 'gameover')
      .setScrollFactor(0).setDepth(10);

    // After 2 s, accept any input to restart
    this.time.delayedCall(2000, () => {
      this.add.text(Config.SCREEN_WIDTH / 2, Config.SCREEN_HEIGHT - 40,
        'Press any key or click to restart',
        { color: '#ffffff', fontSize: '18px', fontFamily: 'monospace' }
      ).setOrigin(0.5).setScrollFactor(0).setDepth(10);

      const restart = () => this.scene.restart();
      this.input.keyboard.once('keydown', restart);
      this.input.once('pointerdown', restart);
    });
  }

  // ── Shooting (raycasting) ────────────────────────────────────
  shoot() {
    const hero = this.hero;
    if (!hero.alive) return;

    if (hero.ammo <= 0) {
      hero.startReload();
      this.sound.play('empty');
      return;
    }

    hero.onShoot();
    this.sound.play('gunshot');

    // Ray direction in world space (mirrors Python's Vec2d(1000,0).rotate(-theta))
    const angle = hero.facingAngle;
    const rdx   = Math.cos(angle) * 1000;
    const rdy   = Math.sin(angle) * 1000;

    const hits = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;

      const hw = e.displayWidth  / 2;
      const hh = e.displayHeight / 2;
      // 4 corners of the enemy bounding box
      const corners = [
        [e.x - hw, e.y - hh],
        [e.x + hw, e.y - hh],
        [e.x - hw, e.y + hh],
        [e.x + hw, e.y + hh],
      ];

      // 2D cross product: offset × ray direction
      const crosses = corners.map(([cx, cy]) => {
        const ox = cx - hero.x;
        const oy = cy - hero.y;
        return ox * rdy - oy * rdx;
      });

      // If sign changes, the ray crosses the bounding box
      const anyPos = crosses.some(c => c >= 0);
      const anyNeg = crosses.some(c => c <= 0);
      if (!(anyPos && anyNeg)) continue;

      // Angle check: direction to enemy must be within 45° of ray
      const edx      = e.x - hero.x;
      const edy      = e.y - hero.y;
      const cross2   = rdx * edy - rdy * edx;
      const dot      = rdx * edx + rdy * edy;
      const angleDiff = Math.abs(Math.atan2(cross2, dot)) * (180 / Math.PI);
      if (angleDiff >= 45) continue;

      const dist = Math.sqrt(edx * edx + edy * edy);
      hits.push({ e, dist });
    }

    hits.sort((a, b) => a.dist - b.dist);

    // Draw bullet tracer in world space (camera handles viewport transform)
    this.bulletLine.lineStyle(2, 0x000000, 1);
    this.bulletLine.beginPath();
    this.bulletLine.moveTo(hero.x, hero.y);

    if (hits.length > 0 && hits[0].dist < Config.SCREEN_WIDTH) {
      const tgt = hits[0].e;
      tgt.damage(10);
      this.bulletLine.lineTo(tgt.x, tgt.y);
    } else {
      this.bulletLine.lineTo(hero.x + rdx, hero.y + rdy);
    }
    this.bulletLine.strokePath();

    if (hero.ammo <= 0) {
      hero.startReload();
      this.sound.play('reload');
    }
  }

  // ── Melee slash ──────────────────────────────────────────────
  slash() {
    const hero = this.hero;
    if (!hero.alive) return;
    hero.onSlash();
    this.sound.play('swish');

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = Math.abs(hero.x - e.x);
      const dy = Math.abs(hero.y - e.y);
      if (dx < 50 && dy < 50) e.damage(50);
    }
  }

  // ── Block management ─────────────────────────────────────────
  updateBlocks(time) {
    const bx = Math.floor(this.hero.x / Config.PIXELS_PER_BLOCK);
    const by = Math.floor(this.hero.y / Config.PIXELS_PER_BLOCK);

    const want = new Set();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        want.add(`${bx + dx},${by + dy}`);
      }
    }

    for (const key of want) {
      if (!this.loadedBlocks.has(key)) this.loadBlock(key);
    }
    for (const key of this.loadedBlocks) {
      if (!want.has(key)) this.unloadBlock(key);
    }
    this.loadedBlocks = want;
  }

  loadBlock(key) {
    if (!this.seeds[key]) {
      this.seeds[key] = Math.floor(Math.random() * 10000000);
    }
    const [bx, by] = key.split(',').map(Number);
    const { bg, fg, en, it } = genBlock(this.seeds[key]);

    const T   = Config.PIXELS_PER_TILE;
    const PB  = Config.PIXELS_PER_BLOCK;
    const bot = this.textures.get('tiles-bottom');
    const top = this.textures.get('tiles-top');

    const bgImages = [];
    const fgImages = [];

    // Background tiles (from tiles-bottom)
    for (const [tileKey, tileId] of Object.entries(bg)) {
      const [tx, ty] = tileKey.split(',').map(Number);
      const wx = bx * PB + tx * T + T / 2;
      const wy = by * PB + ty * T + T / 2;
      const frame = this.getTileFrame(bot, tileId);
      bgImages.push(this.add.image(wx, wy, 'tiles-bottom', frame).setDepth(0));
    }

    // Foreground tiles (from tiles-top)
    for (const [tileKey, tileId] of Object.entries(fg)) {
      const [tx, ty] = tileKey.split(',').map(Number);
      const wx = bx * PB + tx * T + T / 2;
      const wy = by * PB + ty * T + T / 2;
      const frame = this.getTileFrame(top, tileId);
      fgImages.push(this.add.image(wx, wy, 'tiles-top', frame).setDepth(2));
    }

    this.blockTiles[key] = { bg: bgImages, fg: fgImages };

    // Spawn enemies + items once per block (never again after unload)
    if (!this.spawnedBlocks.has(key)) {
      this.spawnedBlocks.add(key);

      for (const [enKey, enType] of Object.entries(en)) {
        const [ex, ey] = enKey.split(',').map(Number);
        const wx = bx * PB + ex * T + T / 2;
        const wy = by * PB + ey * T + T / 2;

        if (enType === 2) {
          this.enemies.push(new Cat(this, wx, wy, this.hero));
        } else {
          const hunter = new Ethunterone(this, wx, wy, this.hero);
          hunter.healthBar = new HealthBar(this, hunter);
          this.enemies.push(hunter);
        }
      }

      for (const itKey of Object.keys(it)) {
        const [ix, iy] = itKey.split(',').map(Number);
        const wx = bx * PB + ix * T + T / 2;
        const wy = by * PB + iy * T + T / 2;
        this.gems.push(new Gem(this, wx, wy));
      }
    }
  }

  unloadBlock(key) {
    const tiles = this.blockTiles[key];
    if (!tiles) return;
    for (const img of tiles.bg) if (img.active) img.destroy();
    for (const img of tiles.fg) if (img.active) img.destroy();
    delete this.blockTiles[key];
  }

  // Add a frame to a texture on first use, then return the frame name.
  // All map tiles are 45×45. Frame name is "tile-N" (N = tile ID).
  getTileFrame(texture, tileId) {
    const name = `tile-${tileId}`;
    if (!texture.has(name)) {
      const tile = TILES[tileId];
      if (!tile) return '__BASE';
      const [col, row] = tile.pos;
      texture.add(name, 0, col * 45, row * 45, 45, 45);
    }
    return name;
  }
}
