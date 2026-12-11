# Game Explorer

## Purpose
Create a bullet hell game, where the user fights an NPC. The player starts with 25 HP and the NPC has 100 HP. The style of the bullet hell game should be reminiscent of Binding of Isaac or Brotato. Create a fighting stage for the user and NPC to fight in. The player can move by using the arrow keys or W,A,S,D. Space fires a visible burning potato projectile. The NPC shoots blue balls that the user must dodge. The player is a potato sprite and the NPC is an ogre sprite. The burning potato attack deals 5 damage initially and has a cooldown of 1 second. Defeating the NPC opens a three-card upgrade selection; only the player's death ends the run and shows the final RESTART screen.

Our setting should be a farm, in which a innocent Potato is using his burning potato special attack to defeat the endless horde of nasty Ogre's who threatens his home. Each wave he gets stronger and stronger but the incoming Ogre gets stronger as well. The game only ends after our Potato player is defeated and the Ogre's successfully eat him. 

## Design
Use phaser for the development https://phaser.io/oss/examples/v4.1.0/games

Create a generic class which the NPC and playable character inherit from.


### Character Functionalities
- All characters should not be able to pass through other characters or objects

### NPC Functionalities
- The NPC is an autonomous ogre that moves and attacks without keyboard control.
- The ogre has 100 HP at the start of every round and resets to 100 HP after the player selects an upgrade.
- Its special attack fires blue projectiles that deal 1 damage each and has a 3-second cooldown.
- The current spray starts with 6 projectiles and gains exactly 1 projectile after every completed round.
- Projectiles are non-tracking after launch and rotate through three patterns by round:
  - Fan: the existing wide, fixed spray.
  - 360 ring: projectiles spread evenly in every direction around the ogre.
  - Beam burst: a narrow burst aimed at the player's launch position; it travels faster than the other patterns at 250 speed.
- The fan and ring use the standard 125 projectile speed. All patterns preserve the current bullet count, cooldown, collision, and damage rules.

### Player Functionalities
- The player moves with the arrow keys or W/A/S/D.
- The player is a 58x58 potato sprite, sized with a centered physics body so it can squeeze through ogre bullet patterns while retaining reliable hit detection.
- Pressing Space fires a visible burning-potato attack at the ogre.
- The burning-potato attack starts at 5 damage, has a 1-second cooldown, and gains +1 damage for every selected DMG Boost card.
- The player starts with 25 HP. HP Boost cards add 10 maximum HP, and selecting any card refills health to the current maximum.
- Speed Boost cards stack at +20 movement speed each.
- The player must dodge the ogre's non-tracking sprays and can attack while moving around the farm arena.
- Player death ends the endless run and shows the final RESTART screen; defeating the ogre opens the next upgrade-card selection instead.

### Gameplay Updates
- Projectile sprites must be visibly scaled to bullet size in the arena, regardless of the source image dimensions.
- The player’s burning-potato projectile must be visible after pressing Space and remain compatible with player hit detection.
- Special-attack collision must use swept projectile paths and process all contacts before destroying projectiles, so neither moving nor stationary characters can intermittently ignore valid hits.
- Characters must have no post-hit invulnerability window; consecutive distinct projectiles must reduce HP immediately. Hit feedback must not hide or fade the character in a way that suggests invulnerability.
- Balance update: the player starts with 25 HP, while the NPC remains at 100 HP.
- Balance update: the NPC spray contains exactly 6 balls per wave, using six distinct, wide, fixed angles.
- Balance update: the player's burning-potato special attack deals 5 damage.
- Balance update: NPC special projectiles move at 125 speed to increase challenge.
- The NPC starts with exactly 6 projectiles per spray wave; each selected upgrade adds exactly 1 projectile to future waves.
- After the NPC is defeated, pause gameplay and show three interactive cards: DMG Boost (+1 player projectile damage), Speed Boost (+20 movement speed), and HP Boost (+10 player maximum HP).
- After selecting a card, refill the player's HP to its current maximum, reset the NPC to 100 HP, clear old projectiles, reset positions and velocities, and resume the same scene.
- Upgrade effects stack endlessly across rounds without a scene restart. Only player death ends the loop and shows the final RESTART screen; that final restart resets the run.
- Ogre pattern update: rotate special-attack patterns by round. Use the existing fan as the first pattern, a full 360-degree ring pattern as the second, and a narrow beam-burst pattern as the third, then cycle these patterns for later rounds.
- Each rotating pattern must preserve the current round's projectile count, speed, cooldown, non-tracking behavior, and reliable per-projectile damage.
- Round-based ogre patterns are selected from the persistent `round`: rounds 1, 4, 7, and later use the original wide fan; rounds 2, 5, 8, and later use a full 360-degree ring; rounds 3, 6, 9, and later use a narrow beam burst aimed at the player at launch.
- Every pattern creates exactly the current `npc.sprayCount` projectiles, so each upgrade's +1 bullet applies to the fan, ring, and beam patterns. Directions are fixed after launch and never track the player.
- The burning-potato source image is 1536x1024, so player projectiles must explicitly render at approximately 42x30 pixels, use a small matching circular physics body, render above the arena, spawn at the player's position, and remain visible for a readable lifetime. They must not render at native image size.
- Visual update: use a farm-themed arena background while keeping the existing health bars and Fight to Zero HP UI.
- HUD layout update: place the player and NPC health bars at the upper-left and upper-right sides of the centered Game Explorer title, with the controls directly below the title.
- Player readability update: make the potato player smaller so it can dodge between bullets; keep its display size and centered physics body aligned so projectile hit detection remains reliable.
- Farm visual update: preload and render `assets/farm-arena.png` as the background behind the playfield.
- HUD layout update: keep the existing health bar style and Fight to zero HP text, with player health upper-left and NPC health upper-right flanking the centered Game Explorer title; place controls directly below the title.
- Player size update: render only the potato player at approximately 58x58 pixels with a proportionally centered physics body; keep the ogre at 76x76 pixels and preserve target.x/y swept projectile detection.


## 3 agents
Separate your tasks into roles that are executed by separate agents: 
- Developer Agent
- Evaluator Agent
- Tester Agent

Developer Agent creates the code based on this DevelopmentDoc.md and outputs its process into a log. 

Evaluator Agent vets whether the intention of the Developer via the log matches the code changes. Its evaulations should be outputted to log.

Tester Agent runs and test the code and outputs it to a log.

## Validation
The purpose of the log is to have a Human in the loop and vet whether all agents are functioning with respect to this doc.
