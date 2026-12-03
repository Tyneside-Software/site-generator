// ---------- Boot ----------
window.addEventListener('load', () => {
  G.data = Save.load();
  if (!G.data || !G.data.campaign) G.data = { version: 1, campaign: newCampaign(), mission: null };
  migrate(G.data);
  // Ask the browser not to evict our storage under disk pressure.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  R.init();
  UI.init();
  if (G.data.mission) {
    updateVis();
    UI.showMission();
    if (G.data.mission.phase === 'enemy') enemyTurn(); // resume an interrupted enemy turn
    else { if (!selUnit()) selectNext(); UI.refresh(); }
  } else {
    Save.write();
    UI.showBase();
  }
});
