// Deep Static — boot.
Save.load();
UI.init();
UI.render();
if (S.run && S.run.combat) {
  if (S.run.combat.phase === 'enemy' && !S.run.combat.over) UI.enemyPhase();
  else UI.checkCombatOver();
}
