# Shardline

A browser tower defence. Four roads, twenty waves, four towers. The opening screen asks which road to hold.

Open `index.html` in Chrome, Edge, or Firefox. The game is static files: no build, no server. If a browser refuses the scripts from a `file://` address, run a local server in this folder:

```powershell
py -m http.server 8765
```

Then open `http://localhost:8765`.

## How to play

You have 50 lives and 650 gold. Enemies walk the road. Anything that leaves the gate costs lives equal to the layers still inside it. Popping a layer pays 1 gold. Four roads share the same twenty waves. Pick one on the opening screen. Each road starts at 50 lives and 650 gold, and clearing wave 20 ends that road.

- **Quill** — fast pierce. It shatters on Plate.
- **Kiln** — a pot of blast. It cracks Plate and splashes a pack. It cannot see Glimmer.
- **Prism** — a magic beam. It sees Glimmer. Its Beacon upgrade reveals Glimmer to every other tower.
- **Briar** — a green tangle on the road. Anything inside walks slower, and the thorns prick it. Plate shrugs the prick off.

Each tower has two upgrade paths. Buying one locks the other. Sell returns 70% of what you spent.

Building happens before the round. Pick a tower and a card on the left of the board says what it does. Space sends the wave, and from then until the road is clear there is nothing to click: the towers play it out. Gold from that wave is spent in the next quiet. If the gate breaks, replay returns to the quiet before that wave, with the towers, gold, and lives from the moment it was sent. A tower can stand on any grass cell whose centre is off the road. X changes speed. 1–4 pick a tower. Esc cancels.

## What this is modelled on

Public rankings in 2026 put **Bloons TD 6** (Ninja Kiwi) first among tower-defence games: the most played, the highest rated, and the one with the deepest mastery. Kingdom Rush is the usual runner-up, and the cleaner game to learn on.

Shardline takes the Bloons TD 6 skeleton:

- towers stand beside a fixed road, not in a maze you draw
- an enemy is a stack of layers, and extra damage skips into the layers inside
- pierce, blast, and magic are different answers
- Plate ignores pierce, the way lead ignores sharp shots
- Glimmer is invisible unless a tower can see it or something reveals it
- each tower commits to an upgrade path
- First, Last, Strong, and Close are real targeting choices
- lives, gold, and selling are the economy
- each wave is sent by hand, then watched through with no further orders

Shardline does not use Ninja Kiwi's or Ironhide's names, art, or characters. It is an original game built as version 1 of that shape.

## Tests

Open `tests/run.html`. It checks layer-skipping, Plate, Glimmer, selling, targeting, and whether a scripted defence can finish the road.
