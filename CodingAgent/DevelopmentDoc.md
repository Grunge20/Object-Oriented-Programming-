# Game Explorer

## Purpose
Create a fighting game, where the user fights an NPC, both player and NPC should have 100 HP, and they both can't be 

## Design
Use phaser for the development https://phaser.io/oss/examples/v4.1.0/games

Create a generic class which the NPC and playable character inherit from.

## Item requirement
- Items can be found in the world and be picked up by the player (only). NPCs cannot pick up items
- Items can be exchanged between NPC and player

### World Requirement
- Open world with some obstacles (e.g. buildings, tree, benches) 
- Available items for pick-up

### Character Functionalities
- All characters should not be able to pass through other characters or objects

### NPC Functionalities
- NPC can do everything the player can except be controlled by the keyboard. 
- Interact with other NPCs in dialogue, but not exchange items

### Player Functionalities
The player should be able to chat with other NPCS and collect items. 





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