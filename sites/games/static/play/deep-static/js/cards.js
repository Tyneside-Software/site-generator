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

// ---------- Neutral pool (v2) ----------
card('overwrite', { name: 'Overwrite', c: 'M', type: 'atk', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 7, 9))} damage. If the target has Firewall, deal ${f.d(5)} more.`,
  play: (g, u) => { const had = g.t && g.t.fw > 0; g.hit(g.t, v(u, 7, 9)); if (had) g.hit(g.t, 5); } });
card('ping', { name: 'Ping', c: 'C', cost: 0, tgt: true,
  text: u => `Apply ${v(u, 1, 2)} Exposed. Draw 1.`, play: (g, u) => { g.status(g.t, 'exposed', v(u, 1, 2)); g.draw(1); } });
card('patchnote', { name: 'Patch Note', c: 'C',
  text: (u, f) => `Gain ${f.b(v(u, 5, 7))} Firewall now and ${f.b(v(u, 5, 7))} at the start of your next turn.`,
  play: (g, u) => { g.block(v(u, 5, 7)); g.c.next.fw = (g.c.next.fw || 0) + v(u, 5, 7); } });
card('shrapnel', { name: 'Shrapnel', c: 'M', type: 'atk',
  text: (u, f) => `Deal ${f.d(v(u, 3, 4), true)} damage to ALL enemies twice.`, play: (g, u) => g.hit('all', v(u, 3, 4), 2) });
card('sparklance', { name: 'Spark Lance', c: 'Y', type: 'atk', tgt: true,
  text: (u, f) => `+1 Heat. Deal ${f.d(v(u, 6, 8))} damage.\nLink: deal ${f.d(5)} more.`,
  play: (g, u) => { g.heat(1); g.hit(g.t, v(u, 6, 8)); if (g.linked) g.hit(g.t, 5); } });
card('honeypot', { name: 'Honeypot', c: 'C', tgt: true,
  text: u => `Apply ${v(u, 2, 3)} Exposed and ${v(u, 1, 2)} Glitched.`,
  play: (g, u) => { g.status(g.t, 'exposed', v(u, 2, 3)); g.status(g.t, 'glitched', v(u, 1, 2)); } });
card('bruteforce', { name: 'Brute Force', c: 'M', type: 'atk', cost: 2, r: 'uncommon', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 5, 6))} damage 4 times.`, play: (g, u) => g.hit(g.t, v(u, 5, 6), 4) });
card('packetstorm', { name: 'Packet Storm', c: 'M', type: 'atk', r: 'uncommon',
  text: (u, f) => `Deal ${f.d(2, true)} damage to random enemies ${v(u, 5, 7)} times.\nLink: 3 more times.`,
  play: (g, u) => g.hit('rand', 2, v(u, 5, 7) + (g.linked ? 3 : 0)) });
card('throttle', { name: 'Throttle', c: 'C', r: 'uncommon', tgt: true,
  text: u => `Apply ${v(u, 3, 4)} Glitched.\nLink: apply it to ALL enemies instead.`,
  play: (g, u) => g.status(g.linked ? 'all' : g.t, 'glitched', v(u, 3, 4)) });
card('siphon', { name: 'Siphon', c: 'M', type: 'atk', cost: 2, r: 'uncommon', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 10, 13))} damage.\nLink: heal ${v(u, 4, 5)} Integrity.`,
  play: (g, u) => { g.hit(g.t, v(u, 10, 13)); if (g.linked) g.heal(v(u, 4, 5)); } });
card('predict', { name: 'Predict', c: 'C', r: 'uncommon',
  text: (u, f) => `Gain Firewall equal to half the attack damage enemies intend this turn, plus ${v(u, 4, 6)} (${f.b(Math.floor(f.incoming / 2) + v(u, 4, 6))}).`,
  play: (g, u) => g.block(Math.floor(incomingAtk(g.run) / 2) + v(u, 4, 6)) });
card('zeroclick', { name: 'Zero Click', c: 'M', type: 'atk', r: 'rare', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 10, 14))} damage. If it kills, gain 2 Cycles and draw 2.`,
  play: (g, u) => { const t = g.t; g.hit(t, v(u, 10, 14)); if (t && !t.alive && !g.c.over) { g.cycles(2); g.draw(2); } } });
card('singularity', { name: 'Singularity', c: 'P', type: 'atk', cost: 3, costUp: 2, r: 'rare',
  text: (u, f) => `Prism. Deal ${f.d(7, true)} damage to ALL enemies 3 times.`, play: g => g.hit('all', 7, 3) });
card('idleprocess', { name: 'Idle Process', c: 'C', type: 'ins', r: 'rare',
  text: u => `Install: at the end of your turn, gain ${v(u, 3, 4)} Firewall for each card left in your hand.`,
  hooks: { turnEnd: (g, p) => g.block(v(p.u, 3, 4) * g.c.hand.length) } });
card('overmind', { name: 'Overmind', c: 'Y', type: 'ins', cost: 2, costUp: 1, r: 'rare',
  text: () => `Install: whenever you Overclock, draw 2.`, hooks: { overclock: g => g.draw(2) } });

// ---------- Aegis (pack 5): Firewall that lasts, Spikes, hitting with your shields ----------
card('shieldbash', { name: 'Shield Bash', c: 'C', type: 'atk', r: 'starter', tag: 'aegis', tgt: true,
  text: (u, f) => `Deal ${v(u, 4, 7)} damage plus half your Firewall (${f.d(v(u, 4, 7) + Math.floor(f.fw / 2))}).`,
  play: (g, u) => g.hit(g.t, v(u, 4, 7) + Math.floor(g.c.fw / 2)) });
card('barricade', { name: 'Barricade', c: 'C', r: 'starter', tag: 'aegis',
  text: (u, f) => `Gain ${f.b(v(u, 7, 10))} Firewall.\nLink: gain ${f.b(3)} more.`,
  play: (g, u) => { g.block(v(u, 7, 10)); if (g.linked) g.block(3); } });
card('ram', { name: 'Ram', c: 'C', type: 'atk', cost: 2, costUp: 1, pack: 5, tag: 'aegis', tgt: true,
  text: (u, f) => `Deal damage equal to your Firewall (${f.d(f.fw)}).`, play: g => g.hit(g.t, g.c.fw) });
card('thornweave', { name: 'Thornweave', c: 'C', pack: 5, tag: 'aegis',
  text: (u, f) => `Gain ${f.b(v(u, 5, 7))} Firewall. Until your next turn, attackers take ${v(u, 3, 4)} damage per hit.`,
  play: (g, u) => { g.block(v(u, 5, 7)); g.status('self', 'spikes', v(u, 3, 4)); } });
card('fortify', { name: 'Fortify', c: 'C', cost: 1, costUp: 0, pack: 5, tag: 'aegis', purge: true,
  text: (u, f) => `Double your Firewall (+${f.b(Math.min(20, f.fw))}, max +20). Purge.`,
  play: g => g.block(Math.min(20, g.c.fw)) });
card('rampart', { name: 'Rampart', c: 'C', type: 'ins', cost: 2, r: 'uncommon', pack: 5, tag: 'aegis',
  text: (u, f) => `Install: at the end of your turn, gain ${f.b(v(u, 4, 6))} Firewall.`,
  hooks: { turnEnd: (g, p) => g.block(v(p.u, 4, 6)) } });
card('riposte', { name: 'Riposte', c: 'M', type: 'atk', r: 'uncommon', pack: 5, tag: 'aegis', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 6, 8))} damage. If you have 10+ Firewall, deal it twice.`,
  play: (g, u) => g.hit(g.t, v(u, 6, 8), g.c.fw >= 10 ? 2 : 1) });
card('hardlight', { name: 'Hardlight', c: 'C', type: 'ins', r: 'uncommon', pack: 5, tag: 'aegis',
  text: u => `Install: whenever you gain Firewall, deal ${v(u, 2, 3)} damage to a random enemy.`,
  hooks: { blockGain: (g, p) => g.hit('rand', v(p.u, 2, 3), 1, true) } });
card('citadel', { name: 'Citadel', c: 'C', cost: 3, costUp: 2, r: 'rare', pack: 5, tag: 'aegis', purge: true,
  text: (u, f) => `Gain ${f.b(30)} Firewall. Purge.`, play: g => g.block(30) });
card('shieldburst', { name: 'Shield Burst', c: 'C', type: 'atk', cost: 2, r: 'rare', pack: 5, tag: 'aegis',
  text: (u, f) => `Lose all your Firewall. Deal ${v(u, '1.5', '2')}× that much damage to ALL enemies (${f.d(Math.floor(f.fw * v(u, 1.5, 2)), true)}).`,
  play: (g, u) => { const n = g.c.fw; g.c.fw = 0; if (n) g.hit('all', Math.floor(n * v(u, 1.5, 2))); } });

// ---------- Cipher (pack 6): Prism, forced Links, long chains ----------
card('splice', { name: 'Splice', c: 'P', cost: 0, r: 'starter', tag: 'cipher',
  text: (u, f) => `Prism. Gain ${f.b(v(u, 2, 4))} Firewall. Draw 1.`,
  play: (g, u) => { g.block(v(u, 2, 4)); g.draw(1); } });
card('echo', { name: 'Echo', c: 'M', type: 'atk', r: 'starter', tag: 'cipher', tgt: true,
  text: (u, f) => `Deal ${f.d(v(u, 5, 7))} damage.\nLink: deal it again.`,
  play: (g, u) => g.hit(g.t, v(u, 5, 7), g.linked ? 2 : 1) });
card('relay', { name: 'Relay', c: 'C', cost: 0, pack: 6, tag: 'cipher',
  text: (u, f) => `Gain ${f.b(v(u, 3, 5))} Firewall.\nLink: gain 1 Cycle.`,
  play: (g, u) => { g.block(v(u, 3, 5)); if (g.linked) g.cycles(1); } });
card('combobreaker', { name: 'Combo Breaker', c: 'M', type: 'atk', pack: 6, tag: 'cipher', tgt: true,
  text: (u, f) => `Deal ${v(u, 4, 6)} damage, plus ${v(u, 3, 4)} per Link this turn (${f.d(v(u, 4, 6) + v(u, 3, 4) * f.links)}).`,
  play: (g, u) => g.hit(g.t, v(u, 4, 6) + v(u, 3, 4) * g.c.linksTurn) });
card('spectrum', { name: 'Spectrum', c: 'P', type: 'atk', pack: 6, tag: 'cipher', tgt: true,
  text: (u, f) => `Prism. Deal ${f.d(v(u, 5, 7))} damage.\nLink: draw 1.`,
  play: (g, u) => { g.hit(g.t, v(u, 5, 7)); if (g.linked) g.draw(1); } });
card('handshake', { name: 'Handshake', c: 'Y', cost: 0, pack: 6, tag: 'cipher',
  text: u => `${v(u, '+1 Heat. ', '')}Your next card this turn Links. Draw 1.`,
  play: (g, u) => { if (!u) g.heat(1); g.c.forceLink = Math.max(g.c.forceLink || 0, 1); g.draw(1); } });
card('polyglot', { name: 'Polyglot', c: 'P', costUp: 0, r: 'uncommon', pack: 6, tag: 'cipher',
  text: () => `Prism. Your next 2 cards this turn Link.`, play: g => { g.c.forceLink = Math.max(g.c.forceLink || 0, 2); } });
card('lattice', { name: 'Lattice', c: 'P', type: 'ins', r: 'uncommon', pack: 6, tag: 'cipher',
  text: u => `Install: your first Link each turn gives 1 Cycle${v(u, '', ' and draws 1')}.`,
  hooks: { link: (g, p) => { if (g.c.linksTurn === 1) { g.cycles(1); if (p.u) g.draw(1); } } } });
card('cipherstorm', { name: 'Cipher Storm', c: 'M', type: 'atk', cost: 2, r: 'rare', pack: 6, tag: 'cipher',
  text: (u, f) => `Deal ${f.d(v(u, 3, 4), true)} damage to ALL enemies once for each other card played this turn, max 8 (${Math.min(8, f.played)}).`,
  play: (g, u) => { const n = Math.min(8, g.c.playedTurn - 1); if (n > 0) g.hit('all', v(u, 3, 4), n); } });
card('perfectchain', { name: 'Perfect Chain', c: 'P', type: 'ins', cost: 3, costUp: 2, r: 'rare', pack: 6, tag: 'cipher',
  text: () => `Install: every card you play Links (except White junk).`, flags: { allLink: true } });
card('infiniteloop', { name: 'Infinite Loop', c: 'C', cost: 0, r: 'rare', pack: 6, tag: 'cipher', purge: true,
  text: (u, f) => `Gain 1 Cycle for every ${v(u, '2 Links', 'Link')} this turn, max 4 (${Math.min(4, Math.floor(f.links / v(u, 2, 1)))}). Purge.`,
  play: (g, u) => { const n = Math.min(4, Math.floor(g.c.linksTurn / v(u, 2, 1))); if (n) g.cycles(n); } });

// ---------- Daemon (pack 7): Drones that fire at the end of your turn ----------
card('deploy', { name: 'Deploy', c: 'Y', r: 'starter', tag: 'daemon',
  text: u => `Gain ${v(u, 1, 2)} Drone${u ? 's' : ''}.\nLink: gain 1 more.`,
  play: (g, u) => g.status('self', 'drones', v(u, 1, 2) + (g.linked ? 1 : 0)) });
card('swarmstrike', { name: 'Swarm Strike', c: 'M', type: 'atk', r: 'starter', tag: 'daemon', tgt: true,
  text: (u, f) => `Deal ${v(u, 4, 6)} damage, plus 2 per Drone (${f.d(v(u, 4, 6) + 2 * f.drones)}).`,
  play: (g, u) => g.hit(g.t, v(u, 4, 6) + 2 * (g.c.st.drones || 0)) });
card('fabricate', { name: 'Fabricate', c: 'Y', cost: 2, costUp: 1, pack: 7, tag: 'daemon',
  text: () => `Gain 2 Drones.`, play: g => g.status('self', 'drones', 2) });
card('escort', { name: 'Escort', c: 'C', pack: 7, tag: 'daemon',
  text: (u, f) => `Gain ${v(u, 4, 6)} Firewall, plus ${v(u, 2, 3)} per Drone (${f.b(v(u, 4, 6) + v(u, 2, 3) * f.drones)}).`,
  play: (g, u) => g.block(v(u, 4, 6) + v(u, 2, 3) * (g.c.st.drones || 0)) });
card('detonate', { name: 'Detonate', c: 'M', type: 'atk', pack: 7, tag: 'daemon', tgt: true, why: 'Needs a Drone',
  text: (u, f) => `Lose 1 Drone. Deal ${f.d(v(u, 14, 19))} damage. Needs a Drone.`,
  canPlay: g => (g.c.st.drones || 0) > 0, play: (g, u) => { g.c.st.drones--; g.hit(g.t, v(u, 14, 19)); } });
card('hivemind', { name: 'Hive Mind', c: 'Y', type: 'ins', cost: 2, costUp: 1, r: 'uncommon', pack: 7, tag: 'daemon',
  text: () => `Install: your Drones deal 2 more damage.`, flags: { droneDmg: 2 } });
card('strafe', { name: 'Strafe', c: 'M', type: 'atk', costUp: 0, r: 'uncommon', pack: 7, tag: 'daemon',
  text: (u, f) => `Your Drones fire now (${f.drones}).\nLink: they fire twice.`,
  play: g => { fireDrones(g); if (g.linked) fireDrones(g); } });
card('assembly', { name: 'Assembly Line', c: 'Y', type: 'ins', costUp: 0, r: 'uncommon', pack: 7, tag: 'daemon',
  text: () => `Install: at the start of your turn, gain 1 Drone.`, hooks: { turnStart: g => g.status('self', 'drones', 1) } });
card('kamikaze', { name: 'Kamikaze', c: 'M', type: 'atk', cost: 2, r: 'uncommon', pack: 7, tag: 'daemon',
  text: (u, f) => `Lose all your Drones. Deal ${f.d(v(u, 7, 10), true)} damage to ALL enemies per Drone lost (${f.drones}).`,
  play: (g, u) => { const n = g.c.st.drones || 0; g.c.st.drones = 0; if (n) g.hit('all', v(u, 7, 10), n); } });
card('mothership', { name: 'Mothership', c: 'Y', type: 'ins', cost: 3, costUp: 2, r: 'rare', pack: 7, tag: 'daemon',
  text: () => `Install: your Drones fire twice at the end of your turn.`, flags: { droneFire: 1 } });
card('nanoforge', { name: 'Nanoforge', c: 'Y', costUp: 0, r: 'rare', pack: 7, tag: 'daemon', purge: true,
  text: (u, f) => `Double your Drones (max 10). Purge.`, play: g => g.status('self', 'drones', g.c.st.drones || 0) });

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
  aegis: ['strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'shieldbash', 'shieldbash', 'barricade'],
  cipher: ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'splice', 'splice', 'echo'],
  daemon: ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'deploy', 'swarmstrike'],
};
// A campaign deck starts from these core cards; the rest is bought from the build budget.
const CORE_DECK = {
  volt: ['strike', 'strike', 'guard', 'guard', 'overvolt', 'arcjump'],
  hex: ['strike', 'strike', 'guard', 'guard', 'seedrot', 'mirrorshell'],
  aegis: ['strike', 'strike', 'guard', 'guard', 'shieldbash', 'barricade'],
  cipher: ['strike', 'strike', 'guard', 'guard', 'splice', 'echo'],
  daemon: ['strike', 'strike', 'guard', 'guard', 'deploy', 'swarmstrike'],
};
const COLOR_NAME = { M: 'Magenta', C: 'Cyan', Y: 'Yellow', P: 'Prism', W: 'White' };
const TYPE_NAME = { atk: 'Attack', skill: 'Skill', ins: 'Install', junk: 'Junk' };
