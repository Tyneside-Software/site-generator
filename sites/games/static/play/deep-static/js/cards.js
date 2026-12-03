// Deep Static — card definitions.
// Colours: M magenta (attack), C cyan (defence/control), Y yellow (heat/power), P prism (links with anything), W white (junk, breaks chains).
// Types: atk, skill, ins (Install = power), junk.
// Rarity: starter, common, uncommon, rare, junk. pack: 0 = base pool, 1–3 = unlock packs. tag: 'volt' | 'hex' leaning.
// text(u, f): f.d(n) formats attack damage with current modifiers, f.b(n) firewall. play(g, u): g is the combat context (combat.js).
const CARDS = {};
function card(key, def) { CARDS[key] = Object.assign({ key, cost: 1, type: 'skill', r: 'common', pack: 0, tgt: false }, def); }
const v = (u, a, b) => (u ? b : a);

// ---------- Starters ----------
card('strike', { name: 'Strike', c: 'M', type: 'atk', r: 'starter', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 6, 9))} damage.`, play: (g, u) => g.hit(g.t, v(u, 6, 9)) });
card('guard', { name: 'Guard', c: 'C', r: 'starter',
  text: (u, f) => `Gain ${f.b(v(u, 5, 8))} Firewall.`, play: (g, u) => g.block(v(u, 5, 8)) });
card('overvolt', { name: 'Overvolt', c: 'Y', cost: 0, r: 'starter', tag: 'volt',
  text: u => `+2 Heat. Draw ${v(u, 1, 2)}.\nLink: gain 1 Cycle.`,
  play: (g, u) => { g.heat(2); g.draw(v(u, 1, 2)); if (g.linked) g.cycles(1); } });
card('arcjump', { name: 'Arc Jump', c: 'M', type: 'atk', cost: 2, r: 'starter', tag: 'volt', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 12, 16))} damage.\nHot: deal ${f.d(6)} more.`,
  play: (g, u) => { g.hit(g.t, v(u, 12, 16)); if (g.hot) g.hit(g.t, 6); } });
card('seedrot', { name: 'Seed Rot', c: 'M', type: 'atk', r: 'starter', tag: 'hex', tgt: true,
  text: (u, f) => `Deal ${f.d(4)} damage. Apply ${v(u, 4, 6)} Corrode.`,
  play: (g, u) => { g.hit(g.t, 4); g.status(g.t, 'corrode', v(u, 4, 6)); } });
card('mirrorshell', { name: 'Mirror Shell', c: 'C', r: 'starter', tag: 'hex',
  text: (u, f) => `Gain ${f.b(v(u, 6, 9))} Firewall.\nLink: apply 1 Glitched to ALL enemies.`,
  play: (g, u) => { g.block(v(u, 6, 9)); if (g.linked) g.status('all', 'glitched', 1); } });

// ---------- Common ----------
card('jab', { name: 'Jab', c: 'M', type: 'atk', cost: 0, tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 4, 6))} damage.\nLink: draw 1.`,
  play: (g, u) => { g.hit(g.t, v(u, 4, 6)); if (g.linked) g.draw(1); } });
card('hack', { name: 'Hack', c: 'M', type: 'atk', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 8, 11))} damage.\nLink: deal ${f.d(4)} more.`,
  play: (g, u) => { g.hit(g.t, v(u, 8, 11)); if (g.linked) g.hit(g.t, 4); } });
card('twinspike', { name: 'Twin Spike', c: 'M', type: 'atk', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 4, 5))} damage twice.`, play: (g, u) => g.hit(g.t, v(u, 4, 5), 2) });
card('broadcast', { name: 'Broadcast', c: 'M', type: 'atk',
  text: (u, f) => `Deal ${f.d(v(u, 7, 10), true)} damage to ALL enemies.`, play: (g, u) => g.hit('all', v(u, 7, 10)) });
card('exploit', { name: 'Exploit', c: 'M', type: 'atk', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 7, 9))} damage. Apply ${v(u, 2, 3)} Exposed.`,
  play: (g, u) => { g.hit(g.t, v(u, 7, 9)); g.status(g.t, 'exposed', v(u, 2, 3)); } });
card('backtrace', { name: 'Backtrace', c: 'M', type: 'atk', tgt: true, tag: 'hex',
  text: (u, f) => `Deal ${f.d(v(u, 9, 12))} damage. If the target has Corrode, gain 1 Cycle.`,
  play: (g, u) => { const had = g.t && g.t.st.corrode > 0; g.hit(g.t, v(u, 9, 12)); if (had) g.cycles(1); } });
card('slipstream', { name: 'Slipstream', c: 'M', type: 'atk', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 6, 8))} damage. Gain ${f.b(v(u, 4, 6))} Firewall.`,
  play: (g, u) => { g.hit(g.t, v(u, 6, 8)); g.block(v(u, 4, 6)); } });
card('deflect', { name: 'Deflect', c: 'C', cost: 0,
  text: (u, f) => `Gain ${f.b(v(u, 4, 7))} Firewall.`, play: (g, u) => g.block(v(u, 4, 7)) });
card('partition', { name: 'Partition', c: 'C', cost: 2,
  text: (u, f) => `Gain ${f.b(v(u, 12, 16))} Firewall.\nLink: draw 1.`,
  play: (g, u) => { g.block(v(u, 12, 16)); if (g.linked) g.draw(1); } });
card('scan', { name: 'Scan', c: 'C',
  text: u => `Draw ${v(u, 2, 3)}.\nLink: draw 1 more.`, play: (g, u) => g.draw(v(u, 2, 3) + (g.linked ? 1 : 0)) });
card('staticfield', { name: 'Static Field', c: 'C',
  text: (u, f) => `Gain ${f.b(v(u, 6, 8))} Firewall. Apply 1 Glitched to ALL enemies.`,
  play: (g, u) => { g.block(v(u, 6, 8)); g.status('all', 'glitched', 1); } });
card('corrupt', { name: 'Corrupt', c: 'C', tgt: true, tag: 'hex',
  text: u => `Apply ${v(u, 6, 9)} Corrode.`, play: (g, u) => g.status(g.t, 'corrode', v(u, 6, 9)) });
card('quarantine', { name: 'Quarantine', c: 'C', tgt: true,
  text: (u, f) => `Apply ${v(u, 2, 3)} Glitched. Gain ${f.b(5)} Firewall.`,
  play: (g, u) => { g.status(g.t, 'glitched', v(u, 2, 3)); g.block(5); } });
card('coldboot', { name: 'Cold Boot', c: 'C', tag: 'volt',
  text: (u, f) => `−${v(u, 4, 6)} Heat. Gain ${f.b(v(u, 5, 8))} Firewall.`,
  play: (g, u) => { g.heat(-v(u, 4, 6)); g.block(v(u, 5, 8)); } });
card('flare', { name: 'Flare', c: 'Y', type: 'atk', tgt: true, tag: 'volt',
  text: (u, f) => `+2 Heat. Deal ${f.d(v(u, 9, 12))} damage.\nHot: deal ${f.d(5)} more.`,
  play: (g, u) => { const hot = g.hot; g.heat(2); g.hit(g.t, v(u, 9, 12)); if (hot) g.hit(g.t, 5); } });
card('vent', { name: 'Vent', c: 'Y', type: 'atk', tgt: true, tag: 'volt',
  text: (u, f) => `Lose all Heat. Deal ${v(u, 2, 3)}× that much damage.`,
  play: (g, u) => { const h = g.c.heat; g.heat(-h); if (h) g.hit(g.t, h * v(u, 2, 3)); } });
card('thermalshield', { name: 'Thermal Shield', c: 'Y',
  text: (u, f) => `+2 Heat. Gain ${f.b(v(u, 8, 11))} Firewall.\nHot: gain ${f.b(4)} more.`,
  play: (g, u) => { const hot = g.hot; g.heat(2); g.block(v(u, 8, 11)); if (hot) g.block(4); } });
card('kindle', { name: 'Kindle', c: 'Y', cost: 0, tag: 'volt',
  text: u => `+3 Heat. Draw ${v(u, 1, 2)}.`, play: (g, u) => { g.heat(3); g.draw(v(u, 1, 2)); } });
card('sparkplug', { name: 'Spark Plug', c: 'Y', purge: true,
  text: u => `+2 Heat. Gain ${v(u, 1, 2)} Boost.`, play: (g, u) => { g.heat(2); g.status('self', 'boost', v(u, 1, 2)); } });
card('ignite', { name: 'Ignite', c: 'Y', tgt: true,
  text: u => `+2 Heat. Apply ${v(u, 4, 6)} Corrode.\nHot: apply it to ALL enemies.`,
  play: (g, u) => { const hot = g.hot; g.heat(2); g.status(hot ? 'all' : g.t, 'corrode', v(u, 4, 6)); } });
card('capacitor', { name: 'Capacitor', c: 'Y', purge: true,
  text: u => `Next turn, gain ${v(u, 2, 3)} Cycles.`, play: (g, u) => { g.c.next.cycles += v(u, 2, 3); } });

// ---------- Uncommon ----------
card('chainlightning', { name: 'Chain Lightning', c: 'M', type: 'atk', cost: 2, r: 'uncommon',
  text: (u, f) => `Deal ${f.d(v(u, 7, 9), true)} damage to ALL enemies.\nLink: do it twice.`,
  play: (g, u) => g.hit('all', v(u, 7, 9), g.linked ? 2 : 1) });
card('overload', { name: 'Overload', c: 'Y', type: 'atk', r: 'uncommon', tgt: true, tag: 'volt',
  text: (u, f) => `Deal ${f.d(6)} + ${v(u, 2, 3)}× Heat damage (${f.d(6 + v(u, 2, 3) * f.heat)}).`,
  play: (g, u) => g.hit(g.t, 6 + v(u, 2, 3) * g.c.heat) });
card('phasestrike', { name: 'Phase Strike', c: 'M', type: 'atk', r: 'uncommon', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 10, 14))} damage.\nLink: apply 2 Exposed first.`,
  play: (g, u) => { if (g.linked) g.status(g.t, 'exposed', 2); g.hit(g.t, v(u, 10, 14)); } });
card('finisher', { name: 'Finisher', c: 'M', type: 'atk', cost: 2, r: 'uncommon', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 5, 7))} damage for each other card played this turn (${f.played}).`,
  play: (g, u) => { const n = g.c.playedTurn - 1; if (n > 0) g.hit(g.t, v(u, 5, 7), n); } });
card('rendcode', { name: 'Rend Code', c: 'C', r: 'uncommon', tgt: true, tag: 'hex',
  text: u => `${v(u, 'Double', 'Triple')} the target's Corrode.`,
  play: (g, u) => { if (g.t) g.status(g.t, 'corrode', g.t.st.corrode * v(u, 1, 2)); } });
card('cascade', { name: 'Cascade', c: 'M', type: 'atk', r: 'uncommon', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 5, 7))} damage.\nLink: add a copy of this card to your hand. It Purges.`,
  play: (g, u, inst) => { g.hit(g.t, v(u, 5, 7)); if (g.linked) g.addCard('cascade', 'hand', u, { purge: true }); } });
card('breaker', { name: 'Breaker', c: 'M', type: 'atk', r: 'uncommon', tgt: true,
  text: (u, f) => `Remove the target's Firewall. Deal ${f.d(v(u, 8, 11))} damage.`,
  play: (g, u) => { if (g.t) g.t.fw = 0; g.hit(g.t, v(u, 8, 11)); } });
card('reflex', { name: 'Reflex', c: 'C', r: 'uncommon',
  text: (u, f) => `Gain ${f.b(v(u, 7, 10))} Firewall. Draw 1.\nLink: draw 2 instead.`,
  play: (g, u) => { g.block(v(u, 7, 10)); g.draw(g.linked ? 2 : 1); } });
card('mirrorward', { name: 'Mirror Ward', c: 'C', cost: 2, r: 'uncommon',
  text: (u, f) => `Gain ${f.b(v(u, 11, 14))} Firewall. Until your next turn, attackers take ${v(u, 3, 5)} damage per hit.`,
  play: (g, u) => { g.block(v(u, 11, 14)); g.status('self', 'spikes', v(u, 3, 5)); } });
card('encrypt', { name: 'Encrypt', c: 'C', r: 'uncommon',
  text: (u, f) => `Gain ${f.b(v(u, 6, 9))} Firewall. Your Firewall doesn't clear next turn.`,
  play: (g, u) => { g.block(v(u, 6, 9)); g.c.next.keepFw = true; } });
card('jamsignal', { name: 'Jam Signal', c: 'C', cost: 2, costUp: 1, r: 'uncommon', tgt: true, purge: true,
  text: () => `Jam an enemy: its next intent fizzles. Purge.`, play: g => g.status(g.t, 'jammed', 1) });
card('spread', { name: 'Spread', c: 'C', r: 'uncommon', tgt: true, tag: 'hex',
  text: u => `Apply the target's Corrode${v(u, '', ' +3')} to ALL other enemies.`,
  play: (g, u) => { if (!g.t) return; const n = g.t.st.corrode + v(u, 0, 3); for (const e of g.foes()) if (e !== g.t && n) g.status(e, 'corrode', n); } });
card('defrag', { name: 'Defrag', c: 'C', r: 'uncommon', purge: true, cost: 0,
  text: u => `Shuffle your discard pile into your draw pile. Draw ${v(u, 2, 3)}. Purge.`,
  play: (g, u) => { g.reshuffle(); g.draw(v(u, 2, 3)); } });
card('meltproof', { name: 'Meltproof', c: 'Y', type: 'ins', r: 'uncommon', tag: 'volt',
  text: u => `Install: Meltdowns deal no damage${v(u, '', ' and draw 2')}.`,
  hooks: { meltdown: (g, p) => { if (p.u) g.draw(2); } }, flags: { noMeltDamage: true } });
card('reactor', { name: 'Reactor', c: 'Y', type: 'ins', cost: 2, costUp: 1, r: 'uncommon', tag: 'volt',
  text: () => `Install: at the start of your turn, gain 1 Cycle and +2 Heat.`,
  hooks: { turnStart: g => { g.cycles(1); g.heat(2); } } });
card('afterburn', { name: 'Afterburn', c: 'Y', type: 'ins', r: 'uncommon', tag: 'volt',
  text: u => `Install: whenever you gain Heat, deal ${v(u, 1, 2)} damage per Heat to a random enemy.`,
  hooks: { heatGain: (g, p, n) => g.hit('rand', n * v(p.u, 1, 2), 1, true) } });
card('blaze', { name: 'Blaze', c: 'Y', type: 'atk', cost: 2, r: 'uncommon',
  text: (u, f) => `+4 Heat. Deal ${f.d(v(u, 14, 18), true)} damage to ALL enemies.`,
  play: (g, u) => { g.heat(4); g.hit('all', v(u, 14, 18)); } });
card('thermostat', { name: 'Thermostat', c: 'Y', cost: 0, r: 'uncommon',
  text: u => `Set Heat to 5. Draw ${v(u, 1, 2)}.`, play: (g, u) => { g.heat(5 - g.c.heat); g.draw(v(u, 1, 2)); } });
card('chainprotocol', { name: 'Chain Protocol', c: 'C', type: 'ins', r: 'uncommon',
  text: (u, f) => `Install: whenever you Link, gain ${f.b(v(u, 2, 3))} Firewall.`,
  hooks: { link: (g, p) => g.block(v(p.u, 2, 3)) } });
card('harmonics', { name: 'Harmonics', c: 'M', type: 'ins', r: 'uncommon',
  text: u => `Install: whenever you Link, deal ${v(u, 3, 4)} damage to a random enemy.`,
  hooks: { link: (g, p) => g.hit('rand', v(p.u, 3, 4), 1, true) } });
card('overheatshield', { name: 'Heat Shield', c: 'Y', r: 'uncommon',
  text: (u, f) => `Gain Firewall equal to ${v(u, 2, 3)}× Heat (${f.b(v(u, 2, 3) * f.heat)}).`,
  play: (g, u) => g.block(v(u, 2, 3) * g.c.heat) });

// ---------- Rare ----------
card('supernova', { name: 'Supernova', c: 'Y', type: 'atk', cost: 3, costUp: 2, r: 'rare', tag: 'volt',
  text: (u, f) => `Lose all Heat. Deal 4× that much damage to ALL enemies (${f.d(4 * f.heat, true)}).`,
  play: g => { const h = g.c.heat; g.heat(-h); if (h) g.hit('all', 4 * h); } });
card('prism', { name: 'Prism', c: 'P', cost: 0, r: 'rare', purge: true,
  text: u => `Prism: Links with any colour, and any colour Links with it. Draw ${v(u, 1, 2)}. Purge.`,
  play: (g, u) => g.draw(v(u, 1, 2)) });
card('overclockcore', { name: 'Overclock Core', c: 'Y', type: 'ins', cost: 2, costUp: 1, r: 'rare', tag: 'volt',
  text: () => `Install: you can Overclock twice per turn.`, flags: { overclocks: 1 } });
card('blackice', { name: 'Black ICE', c: 'M', type: 'atk', cost: 2, r: 'rare', tgt: true, purge: true,
  text: (u, f) => `+5 Heat. Deal ${f.d(v(u, 30, 40))} damage. Purge.`,
  play: (g, u) => { g.heat(5); g.hit(g.t, v(u, 30, 40)); } });
card('rootaccess', { name: 'Root Access', c: 'C', cost: 2, r: 'rare', purge: true,
  text: u => `Your other cards cost 1 less this turn.${v(u, '', ' Draw 2.')} Purge.`,
  play: (g, u) => { g.c.discount = 1; if (u) g.draw(2); } });
card('pandemic', { name: 'Pandemic', c: 'C', type: 'ins', cost: 2, r: 'rare', tag: 'hex',
  text: u => `Install: enemy Corrode no longer fades. Apply ${v(u, 3, 5)} Corrode to ALL enemies.`,
  play: (g, u) => g.status('all', 'corrode', v(u, 3, 5)), flags: { corrodeStays: true } });
card('mirrormatrix', { name: 'Mirror Matrix', c: 'P', type: 'ins', cost: 3, costUp: 2, r: 'rare',
  text: () => `Install: the first card you play each turn is played twice.`, flags: { doubleFirst: 1 } });
card('glasscannon', { name: 'Glass Cannon', c: 'M', type: 'ins', r: 'rare',
  text: u => `Install: gain ${v(u, 3, 4)} Boost. Lose 2 Integrity at the end of each turn.`,
  play: (g, u) => g.status('self', 'boost', v(u, 3, 4)), hooks: { turnEnd: g => g.loseHp(2) } });
card('zeroday', { name: 'Zero Day', c: 'M', type: 'atk', cost: 0, r: 'rare', tgt: true,
  text: (u, f) => `Only playable as the first card of a turn. Deal ${f.d(v(u, 12, 16))} damage.`,
  canPlay: g => g.c.playedTurn === 0, play: (g, u) => g.hit(g.t, v(u, 12, 16)) });

// ---------- Unlock pack I ----------
card('crosswire', { name: 'Crosswire', c: 'P', type: 'atk', r: 'common', pack: 1, tgt: true,
  text: (u, f) => `Prism. Deal ${f.d(v(u, 6, 9))} damage.`, play: (g, u) => g.hit(g.t, v(u, 6, 9)) });
card('heatsiphon', { name: 'Heat Siphon', c: 'Y', r: 'common', pack: 1, tag: 'volt',
  text: (u, f) => `−3 Heat. Gain ${f.b(v(u, 3, 4))} Firewall per Heat lost.`,
  play: (g, u) => { const n = Math.min(3, g.c.heat); g.heat(-n); g.block(n * v(u, 3, 4)); } });
card('rustbite', { name: 'Rust Bite', c: 'M', type: 'atk', r: 'common', pack: 1, tgt: true, tag: 'hex',
  text: (u, f) => `Deal ${f.d(v(u, 5, 7))} damage. Apply ${v(u, 2, 3)} Corrode. Link: apply it again.`,
  play: (g, u) => { g.hit(g.t, v(u, 5, 7)); g.status(g.t, 'corrode', v(u, 2, 3) * (g.linked ? 2 : 1)); } });
card('feedbackloop', { name: 'Feedback Loop', c: 'C', r: 'uncommon', pack: 1,
  text: (u, f) => `Gain ${f.b(v(u, 3, 4))} Firewall for each Link this turn (${f.b(v(u, 3, 4) * f.links)}). Draw 1.`,
  play: (g, u) => { g.block(v(u, 3, 4) * g.c.linksTurn); g.draw(1); } });
card('surge', { name: 'Surge', c: 'Y', cost: 0, r: 'uncommon', pack: 1,
  text: u => `+3 Heat. Gain ${v(u, 1, 2)} Cycle${u ? 's' : ''}. Purge.`, purge: true,
  play: (g, u) => { g.heat(3); g.cycles(v(u, 1, 2)); } });
card('scatterbrain', { name: 'Scatter Shot', c: 'M', type: 'atk', cost: 2, r: 'uncommon', pack: 1,
  text: (u, f) => `Deal ${f.d(4, true)} damage to random enemies ${v(u, 4, 6)} times.`,
  play: (g, u) => g.hit('rand', 4, v(u, 4, 6)) });
card('ghostprotocol', { name: 'Ghost Mode', c: 'C', cost: 2, r: 'rare', pack: 1, purge: true,
  text: u => `${v(u, 'Gain 2 Exposed. ', '')}Until your next turn, attacks can't damage your Integrity (Firewall still takes hits). Purge.`,
  play: (g, u) => { g.status('self', 'phased', 1); if (!u) g.status('self', 'exposed', 2); } });
card('meltdownprotocol', { name: 'Fission', c: 'Y', type: 'ins', cost: 1, r: 'rare', pack: 1, tag: 'volt',
  text: u => `Install: whenever you Meltdown, deal ${v(u, 15, 22)} damage to ALL enemies.`,
  hooks: { meltdown: (g, p) => g.hit('all', v(p.u, 15, 22), 1, true) } });

// ---------- Unlock pack II ----------
card('loopback', { name: 'Loopback', c: 'C', r: 'common', pack: 2,
  text: (u, f) => `Gain ${f.b(v(u, 5, 7))} Firewall. Cache.`, cache: true, play: (g, u) => g.block(v(u, 5, 7)) });
card('pulse', { name: 'Pulse', c: 'Y', type: 'atk', r: 'common', pack: 2, tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 5, 7))} damage. Hot: gain 1 Cycle.`,
  play: (g, u) => { const hot = g.hot; g.hit(g.t, v(u, 5, 7)); if (hot) g.cycles(1); } });
card('mitosis', { name: 'Mitosis', c: 'C', r: 'uncommon', pack: 2, tag: 'hex',
  text: u => `Apply ${v(u, 3, 4)} Corrode to ALL enemies. Link: apply ${v(u, 3, 4)} more.`,
  play: (g, u) => g.status('all', 'corrode', v(u, 3, 4) * (g.linked ? 2 : 1)) });
card('overdrive', { name: 'Overdrive', c: 'M', type: 'ins', cost: 2, r: 'uncommon', pack: 2,
  text: u => `Install: at the start of your turn, gain 1 Boost${v(u, '', ' and 3 Firewall')}.`,
  hooks: { turnStart: (g, p) => { g.status('self', 'boost', 1); if (p.u) g.block(3); } } });
card('lightning_rod', { name: 'Lightning Rod', c: 'Y', type: 'atk', r: 'uncommon', pack: 2, tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 3, 4))} damage for each Heat you have (${f.heat}), max 10 hits.`,
  play: (g, u) => { const n = Math.min(10, g.c.heat); if (n) g.hit(g.t, v(u, 3, 4), n); } });
card('quicksave', { name: 'Quicksave', c: 'C', cost: 1, r: 'uncommon', pack: 2,
  text: u => `Cache. Draw ${v(u, 1, 2)}. Next turn draw 1 more.`, cache: true,
  play: (g, u) => { g.draw(v(u, 1, 2)); g.c.next.draw += 1; } });
card('cauterize', { name: 'Cauterize', c: 'Y', r: 'rare', pack: 2, purge: true,
  text: u => `+3 Heat. Heal ${v(u, 6, 9)} Integrity. Purge.`, play: (g, u) => { g.heat(3); g.heal(v(u, 6, 9)); } });
card('omega', { name: 'Omega Strike', c: 'M', type: 'atk', cost: 3, r: 'rare', pack: 2, tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 28, 36))} damage.
Link: gain 2 Cycles.`,
  play: (g, u) => { g.hit(g.t, v(u, 28, 36)); if (g.linked) g.cycles(2); } });

// ---------- Unlock pack III ----------
card('kernelpanic', { name: 'Kernel Panic', c: 'C', cost: 2, r: 'uncommon', pack: 3, purge: true,
  text: u => `Jam ALL enemies. ${v(u, 'Add a Burnout to your discard pile. ', '')}Purge.`,
  play: (g, u) => { g.status('all', 'jammed', 1); if (!u) g.addCard('burnout', 'discard'); } });
card('venom', { name: 'Venom Code', c: 'M', type: 'atk', r: 'common', pack: 3, tgt: true, tag: 'hex',
  text: (u, f) => `Deal ${f.d(v(u, 3, 4))} damage 3 times. Each hit applies 1 Corrode.`,
  play: (g, u) => { for (let i = 0; i < 3; i++) { g.hit(g.t, v(u, 3, 4)); g.status(g.t, 'corrode', 1); } } });
card('cinder', { name: 'Cinder', c: 'Y', cost: 0, r: 'common', pack: 3,
  text: (u, f) => `Deal ${f.d(v(u, 3, 5), true)} damage to ALL enemies. +1 Heat.`,
  play: (g, u) => { g.heat(1); g.hit('all', v(u, 3, 5)); } });
card('bulwarkos', { name: 'Bastion OS', c: 'C', type: 'ins', cost: 2, r: 'rare', pack: 3,
  text: u => `Install: your Firewall no longer clears at the start of your turn${v(u, '', '. Gain 6 Firewall')}.`,
  play: (g, u) => { if (u) g.block(6); }, flags: { keepFw: true } });
card('prismstorm', { name: 'Prism Storm', c: 'P', type: 'atk', cost: 2, r: 'rare', pack: 3,
  text: (u, f) => `Prism. Deal ${f.d(v(u, 5, 6), true)} damage to ALL enemies once per Link this turn, plus once (${f.links + 1}).`,
  play: (g, u) => g.hit('all', v(u, 5, 6), g.c.linksTurn + 1) });
card('autoimmune', { name: 'Autoimmune', c: 'C', r: 'uncommon', pack: 3,
  text: (u, f) => `Remove your Corrode, Glitched and Exposed. Gain ${f.b(v(u, 4, 7))} Firewall.`,
  play: (g, u) => { const s = g.c.st; s.corrode = 0; s.glitched = 0; s.exposed = 0; g.block(v(u, 4, 7)); } });
card('redline', { name: 'Redline', c: 'Y', type: 'ins', cost: 1, r: 'uncommon', pack: 3, tag: 'volt',
  text: u => `Install: Hot triggers at ${v(u, 4, 3)}+ Heat instead of 5. Gain 1 Boost.`,
  play: g => g.status('self', 'boost', 1), hotDrop: u => v(u, 1, 2) });
card('tracer', { name: 'Tracer', c: 'M', type: 'atk', cost: 1, r: 'common', pack: 3, tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 6, 8))} damage. Next turn draw 1 more.`, play: (g, u) => { g.hit(g.t, v(u, 6, 8)); g.c.next.draw += 1; } });

// ---------- Junk ----------
card('burnout', { name: 'Burnout', c: 'W', type: 'junk', r: 'junk', cost: -1,
  text: () => `Unplayable. If this is in your hand at the end of your turn, lose 2 Integrity.` });
card('spam', { name: 'Spam', c: 'W', type: 'junk', r: 'junk', cost: 1, purge: true,
  text: () => `Does nothing. Purge.`, play: () => {} });
card('glitch', { name: 'Glitch', c: 'W', type: 'junk', r: 'junk', cost: -1, purge: true,
  text: () => `Unplayable. Purged at the end of combat.`, tempJunk: true });

const STARTERS = {
  volt: ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'overvolt', 'arcjump'],
  hex: ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'seedrot', 'mirrorshell'],
};
const COLOR_NAME = { M: 'Magenta', C: 'Cyan', Y: 'Yellow', P: 'Prism', W: 'White' };
const TYPE_NAME = { atk: 'Attack', skill: 'Skill', ins: 'Install', junk: 'Junk' };
