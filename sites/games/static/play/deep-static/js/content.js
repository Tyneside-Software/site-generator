// Deep Static — mods (relics), scripts (consumables) and events.
// Mod hooks (all optional):
//   pickup(run), combatStart(g), turnStart(g), cardPlayed(g, def, inst), link(g), overclock(g),
//   meltdown(g), enemyDied(g, e), combatEnd(run, kind)
// Mod flags are read by the engine: see MODFLAG uses in combat.js / run.js.
const MODS = {};
function mod(key, def) { MODS[key] = Object.assign({ key, r: 'common', pack: 0 }, def); }

// Starting mods
mod('heatsink', { name: 'Heat Sink', r: 'start', glyph: '❄', text: 'Overclocking gives 2 Heat instead of 3.', flags: { overclockHeat: -1 } });
mod('bloom', { name: 'Bloom', r: 'start', glyph: '✿', text: 'The first time you apply Corrode each combat, apply 3 more.', flags: { bloom: 3 } });
mod('bulwark', { name: 'Bulwark', r: 'start', glyph: '⛨', text: 'At the start of your turn, keep up to 5 of your Firewall.', flags: { fwKeep: 5 } });
mod('cipherkey', { name: 'Cipher Key', r: 'start', glyph: '⚷', text: 'Your 2nd Link each turn draws a card.', link: g => { if (g.c.linksTurn === 2) g.draw(1); } });
mod('hive', { name: 'Hive', r: 'start', glyph: '⬡', text: 'Start each combat with 1 Drone.', combatStart: g => g.status('self', 'drones', 1) });

// v2 pool mods
mod('dronebay', { name: 'Drone Bay', glyph: '⊹', text: 'Start each combat with 1 Drone.', combatStart: g => g.status('self', 'drones', 1) });
mod('hotcache', { name: 'Hot Cache', glyph: '⇡', text: 'Whenever you Overclock, draw 1.', overclock: g => g.draw(1) });
mod('bounty', { name: 'Bounty Chip', glyph: '⌖', text: 'Elites and bosses drop 25 more credits.', combatEnd: (run, kind) => { if (kind !== 'fight') run.credits += 25; } });
mod('absorber', { name: 'Shock Absorber', r: 'uncommon', glyph: '◫', text: 'At the start of your turn, keep up to 4 of your Firewall.', flags: { fwKeep: 4 } });
mod('recycler', { name: 'Recycler', r: 'uncommon', glyph: '♻', text: 'Whenever you Purge a card, deal 4 damage to a random enemy.',
  cardPlayed: (g, d, inst) => { if (d.type !== 'ins' && (d.purge || inst.purge)) g.hit('rand', 4, 1, true); } });
mod('thermocouple', { name: 'Thermocouple', r: 'uncommon', glyph: '⏚', text: 'Whenever you Meltdown, gain 2 Cycles and draw 2.', meltdown: g => { g.cycles(2); g.draw(2); } });
mod('phasecoil', { name: 'Phase Coil', r: 'rare', glyph: '◌', text: 'On the first turn of each combat, attacks can\'t damage your Integrity.',
  turnStart: g => { if (g.c.turn === 1) g.c.st.phased = 1; } });

// Common
mod('coolingfan', { name: 'Cooling Fan', glyph: '✣', text: 'Heat cools by 3 at the end of your turn instead of 2.', flags: { cool: 1 } });
mod('sparebattery', { name: 'Spare Battery', glyph: '▮', text: 'Gain 1 extra Cycle on the first turn of each combat.', combatStart: g => { g.c.next.cycles += 1; } });
mod('patchkit', { name: 'Patch Kit', glyph: '✚', text: 'Heal 5 Integrity after each combat.', combatEnd: run => healRun(run, 5) });
mod('kernel', { name: 'Firewall Kernel', glyph: '⛉', text: 'Start each combat with 10 Firewall.', combatStart: g => { g.c.fw += 10; } });
mod('sharpcode', { name: 'Sharpened Code', glyph: '✎', text: 'Start each combat with 1 Boost.', combatStart: g => g.status('self', 'boost', 1) });
mod('prismshard', { name: 'Prism Shard', glyph: '◇', text: 'The first card you play each turn Links.', flags: { firstLinks: true } });
mod('coolant', { name: 'Coolant Cell', glyph: '☂', text: 'Meltdowns deal half damage.', flags: { meltHalf: true } });
mod('creditchip', { name: 'Credit Chip', glyph: '¢', text: 'Gain 10 extra credits after each combat.', combatEnd: run => { run.credits += 10; } });
mod('antenna', { name: 'Old Antenna', glyph: 'Ψ', text: 'Max Integrity +8.', pickup: run => { run.maxHp += 8; run.hp += 8; } });
mod('booster', { name: 'Signal Booster', glyph: '≋', text: 'Your 3rd Link each turn gives 1 Cycle.', link: g => { if (g.c.linksTurn === 3) g.cycles(1); } });
mod('rustspores', { name: 'Rust Spores', glyph: '⁂', text: 'When an enemy dies, its Corrode spreads to a random enemy.',
  enemyDied: (g, e) => { if (e.st.corrode > 0) { const t = g.rng.pick(g.foes()); if (t) g.status(t, 'corrode', e.st.corrode); } } });
mod('lens', { name: 'Thermal Lens', glyph: '◎', text: 'Hot triggers at 4+ Heat instead of 5.', flags: { hotDrop: 1 } });
mod('magnet', { name: 'Scrap Magnet', glyph: '⊂', text: 'Fights have a 60% chance to drop a Script instead of 40%.', flags: { scriptChance: 0.2 } });
mod('chalk', { name: 'Tracer Chalk', glyph: '⌇', text: 'Apply 1 Exposed to every enemy at the start of combat.', combatStart: g => g.status('all', 'exposed', 1) });

// Uncommon
mod('buffer', { name: 'Overflow Buffer', r: 'uncommon', glyph: '⊞', text: 'Keep 1 unspent Cycle into your next turn.', flags: { carry: 1 } });
mod('casing', { name: 'Spiked Casing', r: 'uncommon', glyph: '✹', text: 'Start each combat with 3 Spikes (attackers take 3 per hit) for the first 2 turns.',
  combatStart: g => { g.c.st.spikes = 3; g.c.flags.casing = 2; }, turnStart: g => { if (g.c.flags.casing > 0 && g.c.turn <= 2) g.c.st.spikes = Math.max(g.c.st.spikes, 3); } });
mod('socket', { name: 'Lucky Socket', r: 'uncommon', glyph: '⊛', text: 'Card rewards offer 4 choices.', flags: { choices: 1 } });
mod('heatengine', { name: 'Heat Engine', r: 'uncommon', glyph: '⚙', text: 'Whenever you Overclock, deal 5 damage to ALL enemies.', overclock: g => g.hit('all', 5, 1, true) });
mod('embercore', { name: 'Ember Core', r: 'uncommon', glyph: '♦', text: 'If you start your turn with 6+ Heat, gain 1 Cycle.', turnStart: g => { if (g.c.heat >= 6) g.cycles(1); } });
mod('blackbox', { name: 'Black Box', r: 'uncommon', glyph: '■', text: 'The first time you would die, heal to 30% instead. Then this breaks.', flags: { revive: true } });
mod('chainmail', { name: 'Chain Mail', r: 'uncommon', glyph: '⛓', text: 'Whenever you Link, gain 2 Firewall.', link: g => g.block(2) });
mod('vampire', { name: 'Leech Code', r: 'uncommon', glyph: '♥', text: 'Heal 3 whenever you kill an enemy.', enemyDied: g => g.heal(3) });
mod('tuning', { name: 'Tuning Fork', r: 'uncommon', glyph: 'ψ', text: 'Every 10th card you play in a combat deals 12 damage to ALL enemies.',
  cardPlayed: g => { if (g.c.playedCombat % 10 === 0) g.hit('all', 12, 1, true); } });

// Rare
mod('quantum', { name: 'Quantum Cache', r: 'rare', glyph: '⧖', text: 'Draw 1 extra card each turn.', flags: { draw: 1 } });
mod('mirrorcore', { name: 'Mirror Core', r: 'rare', glyph: '⧉', text: 'Prism and Install cards cost 1 less (min 0) the first time each combat.', flags: { cheapFirst: true } });
mod('stormcell', { name: 'Storm Cell', r: 'rare', glyph: 'ϟ', text: 'Your Meltdowns also deal 20 damage to ALL enemies.', meltdown: g => g.hit('all', 20, 1, true) });

// Mod pack (unlock)
mod('ghostkey', { name: 'Ghost Key', r: 'uncommon', pack: 4, glyph: '⚿', text: 'Elites drop an extra card reward.', flags: { eliteCards: 1 } });
mod('compiler', { name: 'Compiler', r: 'common', pack: 4, glyph: '⌘', text: 'Repair sites offer Compile: upgrade 2 random cards.', flags: { compile: true } });
mod('graft', { name: 'Graft', r: 'uncommon', pack: 4, glyph: '⚕', text: 'Whenever you Purge a card, gain 3 Firewall.', flags: { purgeFw: 3 } });
mod('magma', { name: 'Magma Core', r: 'rare', pack: 4, glyph: '♨', text: 'Start each combat at 5 Heat (already Hot).', combatStart: g => g.heat(5) });
mod('crown', { name: 'Neon Crown', r: 'rare', pack: 4, glyph: '♛', text: 'Bosses and elites start combat with 2 Exposed.', combatStart: g => { if (g.c.kind !== 'fight') g.status('all', 'exposed', 2); } });
mod('wallet', { name: 'Burner Wallet', r: 'common', pack: 4, glyph: '₿', text: 'Market prices are 20% lower.', flags: { discount: 0.2 } });

// Boss mods: big upside, real downside.
mod('fusion', { name: 'Fusion Cell', r: 'boss', glyph: '⚛', text: '+1 Cycle every turn. Repair sites can no longer Patch.', flags: { cycles: 1, noPatch: true } });
mod('twinreactor', { name: 'Twin Reactor', r: 'boss', glyph: '☢', text: '+1 Cycle every turn. Overclocking gives 2 more Heat.', flags: { cycles: 1, overclockHeat: 2 } });
mod('neurallink', { name: 'Neural Link', r: 'boss', glyph: '⌬', text: '+1 Cycle every turn. Card rewards offer only 2 choices.', flags: { cycles: 1, choices: -1 } });
mod('darkfiber', { name: 'Dark Fiber', r: 'boss', glyph: '≣', text: '+1 Cycle every turn. Enemies start combat with 1 Boost.', flags: { cycles: 1 }, combatStart: g => g.foes().forEach(e => { e.st.boost += 1; }) });
mod('widebus', { name: 'Wide Bus', r: 'boss', glyph: '⇶', text: 'Draw 2 extra cards each turn. Start each combat with a Burnout in your draw pile.', flags: { draw: 2 }, combatStart: g => g.addCard('burnout', 'draw') });
mod('hotswap', { name: 'Hot Swap', r: 'boss', glyph: '⇄', text: 'You can Overclock twice per turn. Max Integrity −8.', flags: { overclocks: 1 }, pickup: run => { run.maxHp -= 8; run.hp = Math.min(run.hp, run.maxHp); } });
mod('overbus', { name: 'Overvolted Bus', r: 'boss', glyph: '⏛', text: '+1 Cycle every turn. Heat cools by 1 less at the end of your turn.', flags: { cycles: 1, cool: -1 } });
mod('swarmcore', { name: 'Swarm Core', r: 'boss', glyph: '⬢', text: 'Start each combat with 3 Drones. Max Integrity −6.',
  combatStart: g => g.status('self', 'drones', 3), pickup: run => { run.maxHp -= 6; run.hp = Math.min(run.hp, run.maxHp); } });

// ---------- Scripts (consumables, used in combat) ----------
const SCRIPTS = {
  nuke: { name: 'nuke.exe', text: 'Deal 20 damage to an enemy.', tgt: true, use: g => g.hit(g.t, 20, 1, true) },
  heal: { name: 'heal.sh', text: 'Heal 15 Integrity.', use: g => g.heal(15) },
  wall: { name: 'wall.bat', text: 'Gain 14 Firewall.', use: g => g.block(14) },
  cool: { name: 'cool.cmd', text: 'Set Heat to 0. Draw 2.', use: g => { g.heat(-g.c.heat); g.draw(2); } },
  boost: { name: 'boost.dll', text: 'Gain 2 Boost.', use: g => g.status('self', 'boost', 2) },
  expose: { name: 'expose.js', text: 'Apply 3 Exposed to ALL enemies.', use: g => g.status('all', 'exposed', 3) },
  rot: { name: 'rot.py', text: 'Apply 9 Corrode to an enemy.', tgt: true, use: g => g.status(g.t, 'corrode', 9) },
  cycle: { name: 'cycle.bin', text: 'Gain 2 Cycles.', use: g => g.cycles(2) },
  jam: { name: 'jam.ps1', text: 'Jam an enemy: its next intent fizzles.', tgt: true, use: g => g.status(g.t, 'jammed', 1) },
  draw: { name: 'fetch.sql', text: 'Draw 3 cards.', use: g => g.draw(3) },
  drones: { name: 'deploy.exe', text: 'Gain 2 Drones.', use: g => g.status('self', 'drones', 2) },
  fortify: { name: 'fortify.sys', text: 'Double your Firewall (max +20).', use: g => g.block(Math.min(20, g.c.fw)) },
  clean: { name: 'clean.sh', text: 'Remove your Corrode, Exposed and Glitched. Draw 1.', use: g => { const s = g.c.st; s.corrode = 0; s.exposed = 0; s.glitched = 0; g.draw(1); } },
  burst: { name: 'burst.vbs', text: 'Deal 7 damage to ALL enemies.', use: g => g.hit('all', 7, 1, true) },
};

// ---------- Events ----------
// choices: { label, desc, can(run) → bool, go(run) → optional { pick: 'remove'|'upgrade'|'duplicate'|'transform', n } }
const EVENTS = [
  { key: 'terminal', title: 'Abandoned Terminal', text: 'A terminal hums in a dead office. Someone left a session logged in, and something nasty in the cache.',
    choices: [
      { label: 'Download', desc: 'Gain a random uncommon card. Lose 6 Integrity.', go: run => { gainCard(run, randomCard(run, 'uncommon')); hurtRun(run, 6); } },
      { label: 'Wipe a file', desc: 'Remove a card from your deck.', go: () => ({ pick: 'remove', n: 1 }) },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'surgeon', title: 'Back-Alley Medic', text: 'A medic with chrome fingers offers to patch you up. For a price.',
    choices: [
      { label: 'Reinforce (50 cr)', desc: '+7 max Integrity.', can: run => run.credits >= 50, go: run => { run.credits -= 50; run.maxHp += 7; run.hp += 7; } },
      { label: 'Patch (30 cr)', desc: 'Heal 25 Integrity.', can: run => run.credits >= 30, go: run => { run.credits -= 30; healRun(run, 25); } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'server', title: 'Overheated Server', text: 'A server rack glows cherry red. You could squeeze some optimisations out of it before it melts.',
    choices: [
      { label: 'Optimise', desc: 'Upgrade 2 random cards. Add a Burnout to your deck.', go: run => { upgradeRandom(run, 2); gainCard(run, 'burnout'); } },
      { label: 'Cool it down', desc: 'Heal 10 Integrity.', go: run => healRun(run, 10) },
    ] },
  { key: 'ghost', title: 'Data Ghost', text: 'A flickering echo of a dead runner whispers bank codes. It wants company in your deck.',
    choices: [
      { label: 'Take the codes', desc: 'Gain 80 credits. Add a Spam to your deck.', go: run => { run.credits += 80; gainCard(run, 'spam'); } },
      { label: 'Let it rest', desc: 'Gain 15 credits.', go: run => { run.credits += 15; } },
    ] },
  { key: 'mirror', title: 'Hall of Mirrors', text: 'Every reflection runs your code a little differently. One of them looks better than the original.',
    choices: [
      { label: 'Duplicate', desc: 'Copy a card in your deck.', go: () => ({ pick: 'duplicate', n: 1 }) },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'gauntlet', title: 'Firewall Gauntlet', text: 'A corridor of live security. At the end, a locked cache.',
    choices: [
      { label: 'Run it', desc: 'Lose 12 Integrity. Gain a random mod.', go: run => { hurtRun(run, 12); gainMod(run, randomMod(run)); } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'vendor', title: 'Glitched Vendor', text: 'A vending machine dispenses programs at random. It accepts no money, only kicks.',
    choices: [
      { label: 'Kick it twice', desc: 'Gain 2 random common cards.', go: run => { gainCard(run, randomCard(run, 'common')); gainCard(run, randomCard(run, 'common')); } },
      { label: 'Shake it', desc: 'Gain a random Script (if you have room).', go: run => gainScript(run, randomScript(run)) },
    ] },
  { key: 'shrine', title: 'Neon Shrine', text: 'A shrine of dead monitors, still lit. Runners leave offerings here for luck.',
    choices: [
      { label: 'Pray', desc: 'Upgrade a card.', go: () => ({ pick: 'upgrade', n: 1 }) },
      { label: 'Offer 40 cr', desc: 'Remove a card and gain 5 max Integrity.', can: run => run.credits >= 40, go: run => { run.credits -= 40; run.maxHp += 5; run.hp += 5; return { pick: 'remove', n: 1 }; } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'tower', title: 'Cooling Tower', text: 'Cold mist pours down a ventilation shaft. A good place to rest your rig.',
    choices: [
      { label: 'Rest', desc: 'Heal 25% of max Integrity.', go: run => healRun(run, Math.round(run.maxHp * 0.25)) },
      { label: 'Tune', desc: '+4 max Integrity.', go: run => { run.maxHp += 4; run.hp += 4; } },
    ] },
  { key: 'lostrunner', title: 'Lost Runner', text: 'A runner\'s rig, still jacked in. Its owner is long gone. Their best program is still loaded.',
    choices: [
      { label: 'Salvage', desc: 'Gain a random rare card. Lose 8 max Integrity.', go: run => { gainCard(run, randomCard(run, 'rare')); run.maxHp -= 8; run.hp = Math.min(run.hp, run.maxHp); } },
      { label: 'Bury them', desc: 'Remove a card from your deck.', go: () => ({ pick: 'remove', n: 1 }) },
    ] },
  { key: 'noise', title: 'Signal Noise', text: 'The static here rewrites anything that lingers. Hold a program in it and see what comes out.',
    choices: [
      { label: 'Expose a card', desc: 'Transform a card into a random card.', go: () => ({ pick: 'transform', n: 1 }) },
      { label: 'Tune out', desc: '', go: () => {} },
    ] },
  { key: 'kiddie', title: 'Script Kiddie', text: 'A kid in a hoodie sells scripts out of a backpack. "Legit, mostly."',
    choices: [
      { label: 'Buy 2 (35 cr)', desc: 'Gain 2 random Scripts (if you have room).', can: run => run.credits >= 35, go: run => { run.credits -= 35; gainScript(run, randomScript(run)); gainScript(run, randomScript(run)); } },
      { label: 'Teach him', desc: 'Upgrade a random card.', go: run => upgradeRandom(run, 1) },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'broker', title: 'Data Broker', text: 'A broker in a mirrored visor buys code by the kilobyte. No questions asked.',
    choices: [
      { label: 'Sell a card', desc: 'Remove a card from your deck. Gain 45 credits.', go: run => { run.credits += 45; return { pick: 'remove', n: 1 }; } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'sim', title: 'Training Sim', text: 'An old combat simulator still runs drills for nobody. It hurts, but you come out sharper.',
    choices: [
      { label: 'Strike drills', desc: 'Upgrade all your Strikes. Lose 8 Integrity.', can: run => run.deck.some(c => c.key === 'strike' && !c.up),
        go: run => { run.deck.forEach(c => { if (c.key === 'strike') c.up = true; }); hurtRun(run, 8); FX.push({ k: 'toast', text: 'Strikes upgraded' }); } },
      { label: 'Guard drills', desc: 'Upgrade all your Guards. Lose 8 Integrity.', can: run => run.deck.some(c => c.key === 'guard' && !c.up),
        go: run => { run.deck.forEach(c => { if (c.key === 'guard') c.up = true; }); hurtRun(run, 8); FX.push({ k: 'toast', text: 'Guards upgraded' }); } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'bounty', title: 'Bounty Board', text: 'A flickering board lists a target nearby. The pay is good. The target is not friendly.',
    choices: [
      { label: 'Take the contract', desc: 'Fight an elite now. Win and gain 60 extra credits.',
        go: run => { run.event = null; run.bounty = 60; startCombat(run, 'elite', makeRng(run).pick(layerEnc(run).elite)); } },
      { label: 'Leave', desc: '', go: () => {} },
    ] },
  { key: 'slots', title: 'Neon Slots', text: 'A slot machine wired straight into the grid. The reels are code. The odds are… optimistic.',
    choices: [
      { label: 'Bet 30 cr', desc: 'Half the time, win 80 credits.', can: run => run.credits >= 30,
        go: run => { run.credits -= 30; const win = makeRng(run).chance(0.5); if (win) run.credits += 80; FX.push({ k: 'toast', text: win ? 'Jackpot: +80 credits' : 'Nothing. The machine laughs.' }); } },
      { label: 'Walk away', desc: '', go: () => {} },
    ] },
  { key: 'factory', title: 'Drone Factory', text: 'An automated line still stamps out drones for a company that no longer exists.',
    choices: [
      { label: 'Reprogram the line', desc: 'Gain the Drone Bay mod (start each combat with 1 Drone). Lose 10 Integrity.', can: run => !hasMod(run, 'dronebay'),
        go: run => { gainMod(run, 'dronebay'); hurtRun(run, 10); } },
      { label: 'Take a blueprint', desc: 'Add a Deploy to your deck.', go: run => { gainCard(run, 'deploy'); } },
    ] },
  { key: 'prismgate', title: 'Prism Gate', text: 'A gate of split light. Walk through and your code comes out in every colour at once.',
    choices: [
      { label: 'Walk through', desc: 'Add a Prism to your deck. Lose 5 max Integrity.', go: run => { gainCard(run, 'prism'); run.maxHp -= 5; run.hp = Math.min(run.hp, run.maxHp); } },
      { label: 'Study it', desc: 'Upgrade a card.', go: () => ({ pick: 'upgrade', n: 1 }) },
    ] },
];
