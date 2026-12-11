/* Game Explorer: a small Phaser fighting game implemented with reusable characters. */

const WIDTH = 1000;
const HEIGHT = 650;
const ARENA = { left: 36, right: WIDTH - 36, top: 112, bottom: HEIGHT - 36 };
const PLAYER_COLOR = 0xf04444;
const NPC_COLOR = 0x3986e8;
const PLAYER_SPECIAL_DAMAGE = 5;
const ATTACK_COOLDOWN = 1000;
const PLAYER_PROJECTILE_SPEED = 520;
const PLAYER_PROJECTILE_WIDTH = 42;
const PLAYER_PROJECTILE_HEIGHT = 30;
const PLAYER_PROJECTILE_BODY_RADIUS = 14;
const PLAYER_PROJECTILE_LIFETIME = 3000;
// Slow, readable bullet-hell speed so the player has time to see and dodge.
const NPC_PROJECTILE_SPEED = 125;
const NPC_PROJECTILE_LIFETIME = 9000;
// Space out complete spray waves so the player has a real escape window.
const NPC_SPECIAL_INTERVAL = 3000;

class Character extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, color, name, textureKey, maxHp = 100, displaySize = 76) {
    super(scene, x, y, textureKey);
    this.characterColor = color;
    this.characterName = name;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.speed = 230;
    this.attackReadyAt = 0;
    this.isDefeated = false;
    this.displaySize = displaySize;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setCollideWorldBounds(true);
    this.setBounce(0);
    this.setDisplaySize(displaySize, displaySize);
    // Keep the collision body centered on the displayed sprite, rather than
    // relying on offsets from the source image's native texture dimensions.
    const bodyWidth = Math.round(displaySize * (52 / 76));
    const bodyHeight = Math.round(displaySize * (62 / 76));
    this.body.setSize(bodyWidth, bodyHeight);
    this.body.setOffset((displaySize - bodyWidth) / 2, (displaySize - bodyHeight) / 2);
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
    // Hit feedback is tint-only. Alpha never changes, so this is visual
    // feedback rather than an invulnerability or target-wide damage timer.
    this.clearTint();
    this.setTint(0xffd166);
    this.scene.time.delayedCall(90, () => {
      if (!this.isDefeated) this.clearTint();
    });
    if (this.hp === 0) {
      this.isDefeated = true;
      this.setVelocity(0, 0);
      this.setTint(0x555b6d);
      this.scene.handleCharacterDefeat(this);
    }
  }

  createProjectile(target, projectileColor, damage = PLAYER_SPECIAL_DAMAGE) {
    // The source art is 1536x1024, so always configure the fired sprite in
    // world-sized pixels. Never allow the texture's native dimensions to
    // determine the projectile's rendered or physics size.
    const projectile = this.scene.playerProjectiles.create(this.x, this.y, 'burning-potato');
    projectile.setPosition(this.x, this.y);
    projectile.setDisplaySize(PLAYER_PROJECTILE_WIDTH, PLAYER_PROJECTILE_HEIGHT);
    projectile.setCircle(PLAYER_PROJECTILE_BODY_RADIUS, 7, 1);
    projectile.setDepth(30);
    projectile.setAlpha(1);
    projectile.setVisible(true);
    // Keep the color argument part of the shared attack API without tinting
    // away the burning-potato artwork's visible flames.
    void projectileColor;
    projectile.setData('owner', this);
    projectile.setData('team', 'player');
    projectile.setData('damage', damage);
    projectile.setData('hitResolved', false);
    projectile.setData('previousX', this.x);
    projectile.setData('previousY', this.y);
    projectile.body.setAllowGravity(false);
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y).normalize();
    projectile.body.setVelocity(direction.x * PLAYER_PROJECTILE_SPEED, direction.y * PLAYER_PROJECTILE_SPEED);
    this.attackReadyAt = this.scene.time.now + ATTACK_COOLDOWN;
    this.scene.time.delayedCall(PLAYER_PROJECTILE_LIFETIME, () => {
      if (projectile.active) projectile.destroy();
    });
    return projectile;
  }
}

class Player extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, PLAYER_COLOR, 'PLAYER', 'potato-player', 25, 58);
    this.speed = 250;
    this.projectileDamage = PLAYER_SPECIAL_DAMAGE;
  }

  update(cursors, keys) {
    const x = (cursors.left.isDown || keys.left.isDown ? -1 : 0) + (cursors.right.isDown || keys.right.isDown ? 1 : 0);
    const y = (cursors.up.isDown || keys.up.isDown ? -1 : 0) + (cursors.down.isDown || keys.down.isDown ? 1 : 0);
    this.move(x, y);
  }
}

class NPC extends Character {
  constructor(scene, x, y) {
    super(scene, x, y, NPC_COLOR, 'NPC', 'ogre-npc', 100);
    this.speed = 145;
    this.nextSprayAt = 0;
    this.sprayCount = 6;
    this.sprayPattern = 1;
  }

  setSprayPattern(round) {
    // Cycle forever: fan, ring, beam, then back to the fan.
    this.sprayPattern = ((round - 1) % 3) + 1;
  }

  getSprayOffsets() {
    if (this.sprayPattern === 2) {
      // Evenly spaced directions form a complete ring around the ogre.
      return Array.from({ length: this.sprayCount }, (_, index) => (
        (Math.PI * 2 * index) / this.sprayCount
      ));
    }

    if (this.sprayPattern === 3) {
      // A narrow beam aimed once at launch; projectiles never retarget.
      const beamWidth = 0.36;
      return Array.from({ length: this.sprayCount }, (_, index) => {
        if (this.sprayCount === 1) return 0;
        return -beamWidth / 2 + (beamWidth * index) / (this.sprayCount - 1);
      });
    }

    // Pattern 1: the original wide fan with clear dodge lanes.
    return Array.from({ length: this.sprayCount }, (_, index) => {
      if (this.sprayCount === 1) return 0;
      return -1.5 + (3 * index) / (this.sprayCount - 1);
    });
  }

  fireSpray(target) {
    const centerAngle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const sprayAngles = this.getSprayOffsets();
    // Keep the spray threatening but slow enough that the player has time to
    // read the fixed directions and dodge it.
    const speed = this.sprayPattern === 3 ? 250 : NPC_PROJECTILE_SPEED;

    for (const offset of sprayAngles) {
      const projectile = this.scene.npcProjectiles.create(this.x, this.y, 'projectile');
      projectile.setTint(NPC_COLOR);
      projectile.setCircle(12);
      projectile.setData('owner', this);
      projectile.setData('team', 'npc');
      projectile.setData('damage', 1);
      projectile.setData('hitResolved', false);
      projectile.setData('previousX', this.x);
      projectile.setData('previousY', this.y);
      projectile.body.setAllowGravity(false);
      this.scene.physics.velocityFromAngle(
        Phaser.Math.RadToDeg(centerAngle + offset),
        speed,
        projectile.body.velocity,
      );
      this.scene.time.delayedCall(NPC_PROJECTILE_LIFETIME, () => {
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

    // Each spray is a special attack made of non-tracking projectiles with
    // different directions. The interval gives the player time to escape the
    // previous wave before another one is launched.
    if (!this.isDefeated && distance < 520 && this.scene.time.now >= this.nextSprayAt) {
      this.fireSpray(target);
      this.nextSprayAt = this.scene.time.now + NPC_SPECIAL_INTERVAL;
    }
  }
}

class FightScene extends Phaser.Scene {
  constructor() { super('FightScene'); }

  preload() {
    this.load.image('farm-arena', 'assets/farm-arena.png');
    this.load.image('potato-player', 'assets/potato-player.png');
    this.load.image('ogre-npc', 'assets/ogre-npc.png');
    this.load.image('burning-potato', 'assets/burning-potato.png');
  }

  create() {
    this.gameOver = false;
    this.phase = 'playing';
    this.round = 1;
    this.drawArena();
    this.createTextures();
    this.player = new Player(this, 210, 360);
    this.npc = new NPC(this, 790, 360);
    this.npc.setSprayPattern(this.round);
    // Separate teams so bullets never collide with or cancel one another.
    const projectileConfig = { classType: Phaser.Physics.Arcade.Image, runChildUpdate: false };
    this.playerProjectiles = this.physics.add.group(projectileConfig);
    this.npcProjectiles = this.physics.add.group(projectileConfig);
    this.walls = this.physics.add.staticGroup();
    this.createWalls();
    this.characterCollider = this.physics.add.collider(this.player, this.npc);
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.npc, this.walls);
    this.physics.add.collider(this.playerProjectiles, this.walls, this.destroyProjectile, null, this);
    this.physics.add.collider(this.npcProjectiles, this.walls, this.destroyProjectile, null, this);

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
    this.add.image(WIDTH / 2, HEIGHT / 2, 'farm-arena').setDisplaySize(WIDTH, HEIGHT).setDepth(-10);
    this.add.rectangle(WIDTH / 2, 56, WIDTH, 112, 0x17301f, 0.78).setDepth(-5);
    this.add.text(WIDTH / 2, 20, 'GAME EXPLORER', { fontFamily: 'Arial', fontSize: '30px', color: '#f5f8ff', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, 49, 'Fight to zero HP', { fontFamily: 'Arial', fontSize: '16px', color: '#e1f0d3' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, 81, 'ARROW KEYS / W A S D  ·  SPACE: FIRE BURNING POTATO', { fontFamily: 'Arial', fontSize: '14px', color: '#f0f8e8' }).setOrigin(0.5);
    this.add.rectangle(WIDTH / 2, 112, WIDTH - 70, 4, 0x8db36a).setDepth(-4);
  }

  createWalls() {
    const wallColor = 0x576f98;
    for (const [x, y, width, height] of [[WIDTH / 2, ARENA.top, WIDTH - 70, 10], [WIDTH / 2, ARENA.bottom, WIDTH - 70, 10], [ARENA.left, (ARENA.top + ARENA.bottom) / 2, 10, ARENA.bottom - ARENA.top], [ARENA.right, (ARENA.top + ARENA.bottom) / 2, 10, ARENA.bottom - ARENA.top]]) {
      const wall = this.add.rectangle(x, y, width, height, wallColor).setVisible(false);
      this.walls.add(wall);
    }
  }

  createHud() {
    this.playerLabel = this.add.text(55, 20, 'PLAYER  25 / 25', { fontFamily: 'Arial', fontSize: '18px', color: '#ff8787', fontStyle: 'bold' });
    this.npcLabel = this.add.text(WIDTH - 55, 20, 'NPC  100 / 100', { fontFamily: 'Arial', fontSize: '18px', color: '#74b4ff', fontStyle: 'bold' }).setOrigin(1, 0);
    this.playerBar = this.add.rectangle(55, 49, 250, 12, PLAYER_COLOR).setOrigin(0, 0.5);
    this.npcBar = this.add.rectangle(WIDTH - 55, 49, 250, 12, NPC_COLOR).setOrigin(1, 0.5);
    this.cooldownLabel = this.add.text(WIDTH / 2, 101, 'READY', { fontFamily: 'Arial', fontSize: '14px', color: '#d8f2c5', fontStyle: 'bold' }).setOrigin(0.5);
  }

  updateHud() {
    if (!this.player || !this.npc) return;
    this.playerLabel.setText(`PLAYER  ${this.player.hp} / ${this.player.maxHp}`);
    this.npcLabel.setText(`NPC  ${this.npc.hp} / ${this.npc.maxHp}`);
    this.playerBar.setScale(this.player.hp / this.player.maxHp, 1);
    this.npcBar.setScale(this.npc.hp / this.npc.maxHp, 1);
  }

  playerAttack() {
    if (this.phase === 'playing' && this.player.canAttack(this.time.now)) {
      this.player.createProjectile(this.npc, PLAYER_COLOR, this.player.projectileDamage);
    }
  }

  resolveProjectileHits() {
    this.resolveTeamHits(this.playerProjectiles, 'player', this.npc);
    this.resolveTeamHits(this.npcProjectiles, 'npc', this.player);
  }

  resolveTeamHits(projectileGroup, team, target) {
    const contacts = [];

    // First collect every contact without destroying anything. Destroying a
    // child while Phaser is iterating the group can skip the next projectile,
    // which is especially visible when several bullets hit a stationary
    // character during the same frame.
    projectileGroup.children.each((projectile) => {
      if (!projectile.active || projectile.getData('team') !== team || projectile.getData('hitResolved')) return;
      if (!target || target.isDefeated || !target.body) return;

      // Resolve hits ourselves instead of relying on Arcade overlap ordering.
      // Treat every projectile as a swept circle: checking the complete path
      // between frames prevents fast shots from tunneling through a target,
      // while the generous target radius makes contact reliable at sprite
      // edges. This intentionally avoids Phaser's rectangle/line geometry
      // helpers, whose edge cases caused intermittent missed hits.
      const projectileRadius = Number.isFinite(projectile.body?.halfWidth)
        ? projectile.body.halfWidth
        : 12;
      // Use the visible sprite's world center. The physics body's center can
      // include scaled texture offsets and is not the authoritative center of
      // the 76x76 character shown to the player.
      const targetRadius = Math.max(target.displayWidth, target.displayHeight) / 2 + 12;
      const hitRadius = projectileRadius + targetRadius;
      const previousX = projectile.getData('previousX');
      const previousY = projectile.getData('previousY');
      const startX = Number.isFinite(previousX) ? previousX : projectile.x;
      const startY = Number.isFinite(previousY) ? previousY : projectile.y;
      const targetX = target.x;
      const targetY = target.y;
      const segmentX = projectile.x - startX;
      const segmentY = projectile.y - startY;
      const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
      const targetOffsetX = targetX - startX;
      const targetOffsetY = targetY - startY;
      const projection = segmentLengthSquared === 0
        ? 0
        : Phaser.Math.Clamp(
          (targetOffsetX * segmentX + targetOffsetY * segmentY) / segmentLengthSquared,
          0,
          1,
        );
      const closestX = startX + segmentX * projection;
      const closestY = startY + segmentY * projection;
      const distanceX = targetX - closestX;
      const distanceY = targetY - closestY;
      const hit = distanceX * distanceX + distanceY * distanceY <= hitRadius * hitRadius;
      projectile.setData('previousX', projectile.x);
      projectile.setData('previousY', projectile.y);
      if (!hit) return;

      contacts.push({ projectile, damage: projectile.getData('damage') });
    });

    // Apply the collected contacts only after iteration is complete. Each
    // distinct projectile is marked before its damage is applied, so it can
    // never hit twice while every bullet in the collected frame is honored.
    for (const { projectile, damage } of contacts) {
      if (!projectile.active || projectile.getData('hitResolved')) continue;
      projectile.setData('hitResolved', true);
      target.takeDamage(damage);
      projectile.destroy();
    }
  }

  destroyProjectile(projectile) { projectile.destroy(); }

  handleCharacterDefeat(character) {
    if (character === this.player) {
      this.endGame('OGRE WINS');
    } else if (character === this.npc && this.phase === 'playing') {
      this.showUpgradeSelection();
    }
  }

  clearProjectiles() {
    this.playerProjectiles.clear(true, true);
    this.npcProjectiles.clear(true, true);
  }

  showUpgradeSelection() {
    this.phase = 'cardSelection';
    this.player.setVelocity(0, 0);
    this.npc.setVelocity(0, 0);
    this.clearProjectiles();
    this.physics.pause();

    this.selectionObjects = [];
    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, 900, 330, 0x0c1220, 0.98).setStrokeStyle(3, 0xf5c96b).setDepth(50);
    const title = this.add.text(WIDTH / 2, HEIGHT / 2 - 125, `ROUND ${this.round} CLEARED — CHOOSE AN UPGRADE`, { fontFamily: 'Arial', fontSize: '25px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(51);
    const subtitle = this.add.text(WIDTH / 2, HEIGHT / 2 - 88, 'Your health refills and the ogre gets one more bullet next round.', { fontFamily: 'Arial', fontSize: '15px', color: '#b9c9e3' }).setOrigin(0.5).setDepth(51);
    this.selectionObjects.push(panel, title, subtitle);

    const cards = [
      { title: 'DMG BOOST', body: '+1 burning potato damage', color: 0xff875f, action: () => { this.player.projectileDamage += 1; } },
      { title: 'SPEED BOOST', body: '+20 movement speed', color: 0x75d6a0, action: () => { this.player.speed += 20; } },
      { title: 'HP BOOST', body: '+10 maximum HP', color: 0x74b4ff, action: () => { this.player.maxHp += 10; } },
    ];
    cards.forEach((card, index) => {
      const x = 235 + index * 265;
      const cardBackground = this.add.rectangle(x, HEIGHT / 2 + 35, 220, 145, 0x263652).setStrokeStyle(3, card.color).setInteractive({ useHandCursor: true }).setDepth(51);
      const cardTitle = this.add.text(x, HEIGHT / 2 + 5, card.title, { fontFamily: 'Arial', fontSize: '19px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(52);
      const cardBody = this.add.text(x, HEIGHT / 2 + 48, card.body, { fontFamily: 'Arial', fontSize: '14px', color: '#d9e4f7', align: 'center', wordWrap: { width: 175 } }).setOrigin(0.5).setDepth(52);
      cardBackground.on('pointerover', () => cardBackground.setFillStyle(0x3a4d70));
      cardBackground.on('pointerout', () => cardBackground.setFillStyle(0x263652));
      cardBackground.on('pointerdown', () => {
        card.action();
        this.startNextRound();
      });
      this.selectionObjects.push(cardBackground, cardTitle, cardBody);
    });
  }

  startNextRound() {
    this.selectionObjects?.forEach((object) => object.destroy());
    this.selectionObjects = [];
    this.round += 1;
    this.npc.sprayCount += 1;
    this.player.hp = this.player.maxHp;
    this.player.isDefeated = false;
    this.player.clearTint();
    this.player.setPosition(210, 360);
    this.player.setVelocity(0, 0);
    this.player.attackReadyAt = 0;
    this.npc.hp = this.npc.maxHp;
    this.npc.isDefeated = false;
    this.npc.clearTint();
    this.npc.setPosition(790, 360);
    this.npc.setVelocity(0, 0);
    this.npc.nextSprayAt = this.time.now + NPC_SPECIAL_INTERVAL;
    this.npc.setSprayPattern(this.round);
    this.clearProjectiles();
    if (this.characterCollider) this.physics.world.removeCollider(this.characterCollider);
    this.characterCollider = this.physics.add.collider(this.player, this.npc);
    this.phase = 'playing';
    this.gameOver = false;
    this.physics.resume();
    this.updateHud();
  }

  endGame(message) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.phase = 'gameOver';
    this.player.setVelocity(0, 0);
    this.npc.setVelocity(0, 0);
    this.physics.pause();
    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, 440, 230, 0x0c1220, 0.96).setStrokeStyle(3, 0x7187ad);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 65, 'GAME OVER', { fontFamily: 'Arial', fontSize: '38px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 - 15, message, { fontFamily: 'Arial', fontSize: '22px', color: '#78b8ff', fontStyle: 'bold' }).setOrigin(0.5);
    const restart = this.add.text(WIDTH / 2, HEIGHT / 2 + 60, 'RESTART', { fontFamily: 'Arial', fontSize: '20px', color: '#172238', backgroundColor: '#f5f8ff', padding: { left: 28, right: 28, top: 12, bottom: 12 } }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    restart.on('pointerdown', () => this.scene.restart());
    restart.on('pointerover', () => restart.setStyle({ backgroundColor: '#a9c9ff' }));
    restart.on('pointerout', () => restart.setStyle({ backgroundColor: '#f5f8ff' }));
    void panel;
  }

  update() {
    if (this.phase !== 'playing' || this.gameOver) return;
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
