# Iron Vigil

A turn-based squad tactics game in the browser, in the spirit of XCOM: a top-down tile map, a squad of four, cover, line of sight, overwatch and permadeath.

Open `index.html` in Chrome, Edge, or Firefox. The game is static files: no build, no server. If a browser refuses the scripts from a `file://` address, run a local server in this folder:

```powershell
py -m http.server 8737
```

Then open `http://localhost:8737`.

## How to play

Everyone starts as a Rifleman. Each victory unlocks a new class: Sniper, Breacher, Heavy, Demolitions and Medic. Training a soldier into a class costs credits, and each new class comes with one free training. The Armory sells upgrades that apply to every soldier of a class. Mixed squads earn bonus credits, and three or more classes give the whole squad +5 aim.

Twenty hand-made missions across four chapters bring new objectives (retrieve, defend, rescue, disarm, boss) and new enemies. After mission 20 the operations are generated and keep getting harder.

Each soldier has 2 action points: move, dash, shoot, overwatch, reload, or use a class ability. Full cover is −40 to hit and half cover is −20. The angle matters, and a flanked target takes extra crits. A soldier hugging a wall can lean out to fire around it.

Progress saves in the browser after every action. Export a backup file from the Command screen to keep it safe.
