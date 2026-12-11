/* Game Explorer: a small Phaser fighting game implemented with reusable characters. */

const WIDTH = 1000;
const HEIGHT = 650;
const ARENA = { left: 36, right: WIDTH - 36, top: 112, bottom: HEIGHT - 36 };
const PLAYER_COLOR = 0xf04444;
const NPC_COLOR = 0x3986e8;
const DAMAGE = 10;
const ATTACK_COOLDOWN = 5000;
const PLAYER_PROJECTILE_SPEED = 520;
const NPC_PROJECTILE_SPEED = 155;

class Character extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, color, name, textureKey) {
    super(scene, x, y, textureKey);
    this.characterColor = color;
    this.characterName = name;
    this.maxHp = 100;
    this.hp = 100;
    this.speed = 230;
    this.attackReadyAt = 0;
    this.isDefeated = false;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setCollideWorldBounds(true);
    this.setBounce(0);
    this.setDisplaySize(76, 76);
    this.body.setSize(52, 62);
    this.body.setOffset(38, 28);
  }

  move(directionX, directionY) {
    const direction = new Phaser.Math.Vector2(directionX, directionY);
    if (direction.lengthSq() > 1) direction.normalize();
    this.setVelocity(direction.x * this.speed, direction.y * this.speed);
  }

  canAttack(now) {
    return !this.isDefeated && now >= this.attackReadyAt;
  }

  takeDamage(amount) {
    if (this.isDefeated) return;
    this.hp = Math.max(0, this.hp - amount);
    this.scene.updateHud();
    // A hit can arrive while the previous flash is still running. Kill the
    // old tween and explicitly restore full opacity when the new one ends so
    // the potato/ogre can never remain transparent.
    this.scene.tweens.killTweensOf(this);
    this.setAlpha(1);
    this.scene.tweens.add({
      targets: this,
      alpha: 0.3,
      duration: 80,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.setAlpha(1),
    });
    if (this.hp === 0) {
      this.isDefeated = true;
      this.setVelocity(0, 0);
      this.setTint(0x555b6d);
      this.scene.endGame(this === this.scene.player ? 'NPC WINS' : 'PLAYER WINS');
    }
  }

  createProjectile(target, projectileColor, damage = DAMAGE) {
    const projectile = this.scene.projectiles.create(this.x, this.y, 'projectile');
    projectile.setTint(projectileColor);
    projectile.setCircle(12);
    projectile.setData('owner', this);
    projectile.setData('damage', damage);
    projectile.setData('hitResolved', false);
    projectile.body.setAllowGravity(false);
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y).normalize();
    projectile.body.setVelocity(direction.x * PLAYER_PROJECTILE_SPEED, direction.y * PLAYER_PROJECTILE_SPEED);
    this.attackReadyAt = this.scene.time.now + ATTACK_COOLDOWN;
    this.scene.time.delayedCall(2200, () => {
      if (projectile.active) projectile.destroy();
    });
    return projectile;
  }
}

class Player extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, PLAYER_COLOR, 'PLAYER', 'potato-player');
    this.speed = 250;
  }

  update(cursors, keys) {
    const x = (cursors.left.isDown || keys.left.isDown ? -1 : 0) + (cursors.right.isDown || keys.right.isDown ? 1 : 0);
    const y = (cursors.up.isDown || keys.up.isDown ? -1 : 0) + (cursors.down.isDown || keys.down.isDown ? 1 : 0);
    this.move(x, y);
  }
}

class NPC extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, NPC_COLOR, 'NPC', 'ogre-npc');
    this.speed = 145;
    this.nextSprayAt = 0;
  }

  fireSpray(target) {
    const centerAngle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const sprayAngles = [-0.62, -0.31, 0, 0.31, 0.62];
    // Keep the spray threatening but slow enough that the player has time to
    // read the fixed directions and dodge it.
    const speed = NPC_PROJECTILE_SPEED;

    for (const offset of sprayAngles) {
      const projectile = this.scene.projectiles.create(this.x, this.y, 'projectile');
      projectile.setTint(NPC_COLOR);
      projectile.setCircle(12);
      projectile.setData('owner', this);
      projectile.setData('damage', 1);
      projectile.setData('hitResolved', false);
      projectile.body.setAllowGravity(false);
      this.scene.physics.velocityFromAngle(
        Phaser.Math.RadToDeg(centerAngle + offset),
        speed,
        projectile.body.velocity,
      );
      this.scene.time.delayedCall(4000, () => {
        if (projectile.active) projectile.destroy();
      });
    }
  }

  update(target) {
    const distance = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y);
    if (distance > 245) {
      this.move(direction.x, direction.y);
    } else if (distance < 155) {
      this.move(-direction.x, -direction.y);
    } else {
      this.setVelocity(0, 0);
    }

    // This is a firing rate, not an attack cooldown: every spray is a special
    // attack made of non-tracking projectiles with different directions.
    if (!this.isDefeated && distance < 520 && this.scene.time.now >= this.nextSprayAt) {
      this.fireSpray(target);
      this.nextSprayAt = this.scene.time.now + 550;
    }
  }
}

class FightScene extends Phaser.Scene {
  constructor() { super('FightScene'); }

  preload() {
    this.load.image('potato-player', 'assets/potato-player.png');
    this.load.image('ogre-npc', 'assets/ogre-npc.png');
  }

  create() {
    this.gameOver = false;
    this.drawArena();
    this.createTextures();
    this.player = new Player(this, 210, 360);
    this.npc = new NPC(this, 790, 360);
    this.projectiles = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, runChildUpdate: false });
    this.walls = this.physics.add.staticGroup();
    this.createWalls();
    this.physics.add.collider(this.player, this.npc);
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.npc, this.walls);
    this.physics.add.collider(this.projectiles, this.walls, this.destroyProjectile, null, this);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({ up: 'W', left: 'A', down: 'S', right: 'D' });
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.spaceKey.on('down', () => this.playerAttack());
    this.createHud();
    const loadingScreen = document.querySelector('#loading-screen');
    if (loadingScreen) loadingScreen.remove();
  }

  createTextures() {
    const graphics = this.make.graphics({ add: false });
    graphics.fillStyle(0xffffff).fillRect(0, 0, 64, 64).generateTexture('character', 64, 64);
    graphics.clear().fillStyle(0xffffff).fillCircle(12, 12, 12).generateTexture('projectile', 24, 24);
    graphics.destroy();
  }

  drawArena() {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x121a2c);
    this.add.rectangle(WIDTH / 2, 72, WIDTH, 144, 0x1c2b48);
    this.add.text(WIDTH / 2, 26, 'GAME EXPLORER', { fontFamily: 'Arial', fontSize: '30px', color: '#f5f8ff', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, 69, 'Fight to zero HP', { fontFamily: 'Arial', fontSize: '16px', color: '#aabbd6' }).setOrigin(0.5);
    this.add.rectangle(WIDTH / 2, HEIGHT - 18, WIDTH - 70, 36, 0x263652);
    this.add.rectangle(WIDTH / 2, 112, WIDTH - 70, 4, 0x576f98);
    this.add.text(WIDTH / 2, HEIGHT - 18, 'ARROW KEYS / W A S D  ·  SPACE: FIRE RED BALL', { fontFamily: 'Arial', fontSize: '14px', color: '#d9e4f7' }).setOrigin(0.5);
  }

  createWalls() {
    const wallColor = 0x576f98;
    for (const [x, y, width, height] of [[WIDTH / 2, ARENA.top, WIDTH - 70, 10], [WIDTH / 2, ARENA.bottom, WIDTH - 70, 10], [ARENA.left, (ARENA.top + ARENA.bottom) / 2, 10, ARENA.bottom - ARENA.top], [ARENA.right, (ARENA.top + ARENA.bottom) / 2, 10, ARENA.bottom - ARENA.top]]) {
      const wall = this.add.rectangle(x, y, width, height, wallColor).setVisible(false);
      this.walls.add(wall);
    }
  }

  createHud() {
    this.playerLabel = this.add.text(55, 126, 'PLAYER  100 / 100', { fontFamily: 'Arial', fontSize: '18px', color: '#ff8787', fontStyle: 'bold' });
    this.npcLabel = this.add.text(WIDTH - 55, 126, 'NPC  100 / 100', { fontFamily: 'Arial', fontSize: '18px', color: '#74b4ff', fontStyle: 'bold' }).setOrigin(1, 0);
    this.playerBar = this.add.rectangle(55, 153, 290, 12, PLAYER_COLOR).setOrigin(0, 0.5);
    this.npcBar = this.add.rectangle(WIDTH - 55, 153, 290, 12, NPC_COLOR).setOrigin(1, 0.5);
    this.cooldownLabel = this.add.text(WIDTH / 2, 137, 'READY', { fontFamily: 'Arial', fontSize: '14px', color: '#bfe8ca', fontStyle: 'bold' }).setOrigin(0.5);
  }

  updateHud() {
    if (!this.player || !this.npc) return;
    this.playerLabel.setText(`PLAYER  ${this.player.hp} / ${this.player.maxHp}`);
    this.npcLabel.setText(`NPC  ${this.npc.hp} / ${this.npc.maxHp}`);
    this.playerBar.setScale(this.player.hp / this.player.maxHp, 1);
    this.npcBar.setScale(this.npc.hp / this.npc.maxHp, 1);
  }

  playerAttack() {
    if (!this.gameOver && this.player.canAttack(this.time.now)) this.player.createProjectile(this.npc, PLAYER_COLOR);
  }

  resolveProjectileHits() {
    this.projectiles.children.each((projectile) => {
      if (!projectile.active || projectile.getData('hitResolved')) return;
      const owner = projectile.getData('owner');
      const target = owner === this.player ? this.npc : this.player;
      if (!target || target.isDefeated || !target.body) return;

      const projectileCircle = new Phaser.Geom.Circle(projectile.x, projectile.y, 12);
      const targetRectangle = new Phaser.Geom.Rectangle(
        target.body.x,
        target.body.y,
        target.body.width,
        target.body.height,
      );
      if (!Phaser.Geom.Intersects.CircleToRectangle(projectileCircle, targetRectangle)) return;

      // Mark before applying damage. This guarantees one damage event per
      // projectile while allowing multiple different spray balls to damage
      // the player during the same update.
      projectile.setData('hitResolved', true);
      target.takeDamage(projectile.getData('damage'));
      projectile.destroy();
    });
  }

  destroyProjectile(projectile) { projectile.destroy(); }

  endGame(message) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.player.setVelocity(0, 0);
    this.npc.setVelocity(0, 0);
    this.physics.pause();
    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, 440, 230, 0x0c1220, 0.96).setStrokeStyle(3, 0x7187ad);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 65, 'GAME OVER', { fontFamily: 'Arial', fontSize: '38px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 15, message, { fontFamily: 'Arial', fontSize: '22px', color: message === 'PLAYER WINS' ? '#ff8e8e' : '#78b8ff', fontStyle: 'bold' }).setOrigin(0.5);
    const restart = this.add.text(WIDTH / 2, HEIGHT / 2 + 60, 'RESTART', { fontFamily: 'Arial', fontSize: '20px', color: '#172238', backgroundColor: '#f5f8ff', padding: { left: 28, right: 28, top: 12, bottom: 12 } }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restart.on('pointerdown', () => this.scene.restart());
    restart.on('pointerover', () => restart.setStyle({ backgroundColor: '#a9c9ff' }));
    restart.on('pointerout', () => restart.setStyle({ backgroundColor: '#f5f8ff' }));
    void panel;
  }

  update() {
    if (this.gameOver) return;
    this.player.update(this.cursors, this.keys);
    this.npc.update(this.player);
    this.resolveProjectileHits();
    const remaining = Math.max(0, this.player.attackReadyAt - this.time.now);
    this.cooldownLabel.setText(remaining ? `FIRE: ${(remaining / 1000).toFixed(1)}s` : 'READY').setColor(remaining ? '#ffd27d' : '#bfe8ca');
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#121a2c',
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [FightScene],
});
