# Game Explorer

## Purpose
Create a bullet hell game, where the user fights an NPC, both player and NPC should have 100 HP. The style of the bullet hell game should be reminiscant of Binding of Issac or Brotato. Create a fighting stage for the user and NPC to fight in. The player can move by using the arrow keys or the keys W,A,S,D. The player can press space to shoot out a burning potato(This potato isn't a humanoid its just a sprite of a burning potato). The NPC shoots out a continous wave of balls of blue in where the User has to dodge or else the player risks taking massive amount of damage to their health. The player itself is a uniquely generated sprite of a potato and the NPC himself is a uniquely generated sprite of an ogre. The burning potato attack deals damage for 10 HP, and has a cooldown of 1 second. The game itself ends and produces an RESTART screen with the option to restart ONCE the NPC or the user's HP goes down to zero. 

## Design
Use phaser for the development https://phaser.io/oss/examples/v4.1.0/games

Create a generic class which the NPC and playable character inherit from.


### Character Functionalities
- All characters should not be able to pass through other characters or objects

### NPC Functionalities
- NPC can do everything the player can except be controlled by the keyboard and have distinct differences to make it stronger than the player
-NPC can use his own special move which is a recolor of the player's move but his own color.
-NPC should be attacking the user 
-NPC only deals 1 damage per special move thrown 
-NPC does not have a cool down on its special ability
-NPC's special ability does not track towards the player but as a result the NPC's special ability is thrown in a spray pattern 
-Differentiate NPC's spray pattern to make its special ability go into different direction 

### Player Functionalities
The player should be able to attack the NPC and try to deal damage to him 
The player should be able to move around the fighting stage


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