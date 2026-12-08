/**
 * Alert tone generated with the Web Audio API (no audio files needed): an
 * urgent alternating two-tone signal (hi–lo–hi–lo), bright but not harsh
 * (filtered sawtooth + sine body). All alerts use the same tone.
 *
 * Browsers only allow audio after a user gesture, so the context is created
 * and resumed on the first pointer/key interaction with the page.
 */
let context: AudioContext | null = null;
let master: GainNode | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

const getContext = () => {
  if (!context && typeof window !== "undefined" && "AudioContext" in window) {
    // iOS: play even when the ringer switch is set to silent.
    const audioSession = (navigator as Navigator & {
      audioSession?: { type: string };
    }).audioSession;
    if (audioSession) audioSession.type = "playback";

    context = new AudioContext({ latencyHint: "interactive" });
    context.addEventListener("statechange", notify);

    // Compressor keeps the overall level high without clipping.
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    master = context.createGain();
    master.gain.value = 0.9;
    master.connect(compressor).connect(context.destination);
  }
  return context;
};

export const unlockAudio = async () => {
  const ctx = getContext();
  if (ctx && ctx.state !== "running") {
    try {
      await ctx.resume();
    } catch {
      // still locked, retried on the next gesture
    }
  }
  notify();
};

export const isAudioUnlocked = () => context?.state === "running";

export const subscribeAudioState = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

if (typeof window !== "undefined") {
  const onGesture = () => void unlockAudio();
  window.addEventListener("pointerdown", onGesture, { capture: true });
  window.addEventListener("keydown", onGesture, { capture: true });
}

/** One note of the urgent two-tone signal. */
const signalNote = (
  ctx: AudioContext,
  out: AudioNode,
  frequency: number,
  start: number,
  length: number
) => {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = frequency * 4;
  filter.Q.value = 0.7;

  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(0.5, start + 0.012);
  envelope.gain.setValueAtTime(0.5, start + length - 0.025);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  filter.connect(envelope).connect(out);

  for (const [type, gain] of [
    ["sawtooth", 0.35],
    ["sine", 0.8],
  ] as const) {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const level = ctx.createGain();
    level.gain.value = gain;
    oscillator.connect(level).connect(filter);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
};

export const playAlertTone = () => {
  const ctx = getContext();
  if (!ctx || !master || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.02;

  // two bursts of hi–lo, ~1.6 s in total
  const high = 1046.5; // C6
  const low = 784; // G5
  for (let burst = 0; burst < 2; burst++) {
    for (let i = 0; i < 4; i++) {
      signalNote(
        ctx,
        master,
        i % 2 === 0 ? high : low,
        t + burst * 0.9 + i * 0.19,
        0.17
      );
    }
  }
  navigator.vibrate?.([300, 100, 300, 100, 300]);
};
