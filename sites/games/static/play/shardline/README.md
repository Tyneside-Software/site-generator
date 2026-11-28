# Shardline

A browser tower defence. Four roads, six towers, and a road that does not end. The opening screen asks which road to hold.

Open `index.html` in Chrome, Edge, or Firefox. The game is static files: no build, no server. If a browser refuses the scripts from a `file://` address, run a local server in this folder:

```powershell
py -m http.server 8765
```

Then open `http://localhost:8765`.

## How to play

You have 50 lives and 650 gold. Enemies walk the road. Anything that leaves the gate costs lives equal to the layers still inside it. Popping a layer pays 1 gold, and a wave you survive also pays a round purse, so most quiets have something to buy. The file before the first Plate pays for a kiln. The file before the first Glimmer pays for a prism. Four roads share the waves. The first twenty are a lesson. After that the files keep coming, and they keep getting harder. Later shells are not all Monoliths. A Gloam sheds Glimmers, a Hearth sheds three Spires, a Sliver runs and leaves a Spire, and a Coffer sheds two Bulwarks. A Barrow is slow, and it breaks into three Monoliths. Clinker shrugs off a kiln. A quill chips it. A Brick is a big Clinker. A slow Clamp breaks into Bricks. A Bonfire sheds Cinders. A slow Inferno breaks into three Pyres, and those shed fast Cinders. A Gyre is a bigger blue Coil. Two of them walk apart, and each breaks into three Coils. Past the chart, a Henge breaks into Barrows, a Maelstrom breaks into Gyres, a Caldera breaks into Infernos, and a Keep breaks into Clamps. A kiln still cannot melt a Keep. Pick one road on the opening screen. Each road starts at 50 lives and 650 gold. The run ends when the gate breaks. A Veil is a thick Glimmer. It hides, and it sheds Glimmers. It walks in the glimmer files after wave 100.

- **Quill** — the fast gun, and a short reach. The swift path shreds a file. The heavy path bites a thick body and still does 1 to anything thin. It shatters on Plate, chips Clinker and Brick, and cannot see Glimmer.
- **Kiln** — cracks Plate and shatters on Clinker, Brick, and Clamp. One hot pot and one volley are the crowd control. A further pot is a poor trade for a laser. The children still walk out. The kiln by the gate throws a little further, so those children stay in reach. It cannot see Glimmer.
- **Prism** — the only tower that sees Glimmer and Veil. One path is the hard beam: one foe at a time, and the shot that cracks a single Bulwark. The other reaches further, and Beacon shows what hides to every other tower. Magic cracks Plate.
- **Briar** — the partner for a short quill. A root holds one thick body still. A clinging slow keeps a whole file walking slowly. The prick is light and will not crack Plate.
- **Hive** — one drone per fat shell. The ring only locks. The drone follows that foe until it pops, stays with everything that body sheds, and flies home once those descendants are gone. It will not lock a Plate or a Bulwark on its own. Up to three drones, one foe each, and the finished brood bites harder. A keener drone is for one fat shell: two drones will not share it, and a body of 1200 or more takes 6 from each bolt, more than a heavy quill manages on that one body. A poor buy against a file. It cannot see Glimmer.
- **Laser** — a solid beam with a long reach. It stays on one foe until that body dies or walks out of range, then it takes the next Plate or Bulwark it can reach. It leaves a softer body when a Plate or a Bulwark comes into range. Those take the heavy bite. Anything else takes 1. It does not splash, and it cannot see Glimmer or Veil. It is the better buy once two kilns are down.

Plate shrugs off a quill. Clinker, Brick, and Clamp shrug off a kiln. A Glimmer hides, and anything but magic bites it for half, so the hard beam is what pops a thick one. Two kilns cover a pack. A laser is the better buy after that.

Each tower has two upgrade paths and five ranks. Buying one path locks the other. The later ranks are how a tower keeps up, so the verge does not have to fill with base towers. Sell returns the full cost.

Building happens before the round. Pick a tower and a card on the left of the board says what it does. Space sends the wave, and from then until the road is clear there is nothing to click: the towers play it out. Gold from that wave is spent in the next quiet. If the gate breaks, replay returns to the quiet before that wave, with the towers, gold, and lives from the moment it was sent. A tower can stand on any grass cell whose centre is off the road. X cycles speed through 1×, 2×, 3×, 5×, and 10×. 1–6 pick a tower. Esc cancels. Mobs opens a page of every body that has walked this road, with a picture of each. A body you have not met yet stays off that page. The road pauses while that page is open.

Autoplay is off until it is turned on. A second switch chooses the style, and it starts on Standard. While autoplay is on, both styles send the wave. Standard only buys the next rank on a path already open, and placing stays with you. Smart plays the practised road: it places, chooses the path, upgrades, then sends, and it begins at 2×. A toggles autoplay. Watch this road turns autoplay on and sets the switch to Smart. Pause and the speed button still work.

## What this is modelled on

Public rankings in 2026 put **Bloons TD 6** (Ninja Kiwi) first among tower-defence games: the most played, the highest rated, and the one with the deepest mastery. Kingdom Rush is the usual runner-up, and the cleaner game to learn on.

Shardline takes the Bloons TD 6 skeleton:

- towers stand beside a fixed road, not in a maze you draw
- an enemy is a stack of layers. Popping the outside lets the inside walk out. A heavy shot does not chew through those children
- pierce, blast, and magic are different answers
- Plate ignores pierce, the way lead ignores sharp shots
- Clinker ignores blast, the way fired clay ignores the kiln. Brick and Clamp do the same
- Glimmer is invisible unless a tower can see it or something reveals it, and anything but magic bites it for half
- each tower commits to an upgrade path
- First, Last, Strong, and Close are real targeting choices
- lives, gold, and selling are the economy
- each wave is sent by hand, then watched through with no further orders

Shardline does not use Ninja Kiwi's or Ironhide's names, art, or characters. It is an original game built as version 1 of that shape.

## Tests

Open `tests/run.html`. It checks shedding, Plate, Glimmer, selling, targeting, the first twenty waves, and that the road keeps climbing after them.
