// Monsoon Grand Prix — every sound is a tiny WebAudio synth.
//
// No audio files ship with the game: the engine is an oscillator whose
// pitch follows the speed, the rain is filtered noise, and the countdown
// is three short beeps. Audio only starts after the first key press or
// click, because browsers refuse sound before a gesture.

export function makeAudio() {
  const state = {
    ctx: null, muted: false,
    engineOsc: null, engineGain: null,
    rainGain: null, skidGain: null,
  };

  function ensureContext() {
    if (state.ctx) return state.ctx;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    const ctx = new AudioContext();
    state.ctx = ctx;

    // Engine: a sawtooth through a low-pass filter, quiet under the rain.
    state.engineOsc = ctx.createOscillator();
    state.engineOsc.type = 'sawtooth';
    state.engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 480;
    state.engineGain = ctx.createGain();
    state.engineGain.gain.value = 0;
    state.engineOsc.connect(engineFilter);
    engineFilter.connect(state.engineGain);
    state.engineGain.connect(ctx.destination);
    state.engineOsc.start();

    // Rain: looped white noise through a high-pass filter, always on low.
    const rainBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = rainBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = rainBuffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1400;
    state.rainGain = ctx.createGain();
    state.rainGain.gain.value = 0.028;
    rainSource.connect(rainFilter);
    rainFilter.connect(state.rainGain);
    state.rainGain.connect(ctx.destination);
    rainSource.start();

    // Skid: band-passed noise that fades in while the tyres slide.
    const skidSource = ctx.createBufferSource();
    skidSource.buffer = rainBuffer;
    skidSource.loop = true;
    skidSource.playbackRate.value = 0.7;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    state.skidGain = ctx.createGain();
    state.skidGain.gain.value = 0;
    skidSource.connect(skidFilter);
    skidFilter.connect(state.skidGain);
    state.skidGain.connect(ctx.destination);
    skidSource.start();
    return ctx;
  }

  return {
    // Call from the first key or click handler: creates the context.
    unlock() { ensureContext(); },
    get muted() { return state.muted; },
    toggleMute() {
      state.muted = !state.muted;
      if (state.ctx) {
        if (state.muted) state.ctx.suspend();
        else state.ctx.resume();
      }
      return state.muted;
    },
    // Every frame: engine pitch follows speed, skid follows the slide.
    update(speed, topSpeed, drifting) {
      if (!state.ctx || state.muted) return;
      const ratio = Math.min(1, speed / topSpeed);
      state.engineOsc.frequency.setTargetAtTime(52 + ratio * 165, state.ctx.currentTime, 0.06);
      state.engineGain.gain.setTargetAtTime(0.035 + ratio * 0.05, state.ctx.currentTime, 0.08);
      state.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, state.ctx.currentTime, 0.05);
    },
    // A short beep: the countdown lights (low) and the green light (high).
    beep(high) {
      if (!state.ctx || state.muted) return;
      const ctx = state.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = high ? 880 : 440;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    },
    // The boost strip's whoosh: a quick rising sweep of filtered noise.
    boost() {
      if (!state.ctx || state.muted) return;
      const ctx = state.ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.35);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    },
    // A soft thud when the car leaves the road onto the wet grass.
    thud() {
      if (!state.ctx || state.muted) return;
      const ctx = state.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    },
  };
}
