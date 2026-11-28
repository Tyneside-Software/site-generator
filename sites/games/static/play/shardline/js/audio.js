function createAudio() {
  let ctx = null;
  let muted = false;

  function ac() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    if (muted || !ctx) return;
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  return {
    resume() {
      try { ac(); } catch (err) { /* the browser may block audio until a gesture */ }
    },
    toggle() {
      muted = !muted;
      if (!muted) this.resume();
      return muted;
    },
    get muted() { return muted; },
    play(event) {
      try {
        if (muted) return;
        ac();
        if (event.type === "place") tone(180, 0.09, "triangle", 0.05);
        else if (event.type === "pop") tone(620, 0.04, "square", 0.03);
        else if (event.type === "shoot" && event.kind === "bomb") tone(140, 0.08, "sawtooth", 0.03);
        else if (event.type === "shoot" && event.kind === "laser") tone(740, 0.03, "sine", 0.015);
        else if (event.type === "leak") tone(90, 0.2, "sawtooth", 0.05);
        else if (event.type === "upgrade") tone(440, 0.08, "triangle", 0.04);
        else if (event.type === "win") {
          tone(523, 0.15, "triangle", 0.05);
          tone(659, 0.2, "triangle", 0.05);
        } else if (event.type === "lose") tone(110, 0.35, "triangle", 0.05);
      } catch (err) { /* ignore audio failures */ }
    },
  };
}
