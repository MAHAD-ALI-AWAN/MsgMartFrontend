// The sounds of a call, made with the browser's own audio so no files are needed.

type Kind = "ringback" | "ringtone";

// [frequencies in Hz, seconds on, seconds off]: the caller's "beep beep", and the ringing of an incoming call.
const PATTERNS: Record<Kind, { hz: number[]; on: number; off: number; gain: number }> = {
  ringback: { hz: [425], on: 1, off: 3, gain: 0.12 },
  ringtone: { hz: [440, 480], on: 1.2, off: 2.4, gain: 0.18 },
};

/** Plays the pattern until the returned function is called. */
export function startTone(kind: Kind): () => void {
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return () => undefined;
  const context = new Context();
  const { hz, on, off, gain } = PATTERNS[kind];
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(context.destination);
  for (const frequency of hz) {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(level);
    oscillator.start();
  }
  const beep = () => {
    const now = context.currentTime;
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + 0.03);
    level.gain.setValueAtTime(gain, now + on - 0.03);
    level.gain.linearRampToValueAtTime(0, now + on);
  };
  void context.resume();
  beep();
  const timer = setInterval(beep, (on + off) * 1000);
  return () => {
    clearInterval(timer);
    void context.close().catch(() => undefined);
  };
}
