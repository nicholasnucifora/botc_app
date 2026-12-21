/**
 * Sounds and vibration for timers. Browsers only allow sound after the user has touched the
 * page, so `unlockAudio` runs on every tap (cheap after the first); tones are generated, so
 * there are no audio files to download.
 */

let context: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
  } catch {
    // No Web Audio: alerts fall back to vibration and the on-screen warning.
  }
}

function tone(frequency: number, durationMs: number, startIn = 0): void {
  if (!context || context.state !== 'running') return;
  const start = context.currentTime + startIn;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + durationMs / 1000 + 0.05);
}

export interface AlertOptions {
  sound: boolean;
  vibrate: boolean;
}

/** One short beep: a minute left. */
export function warningAlert({ sound, vibrate }: AlertOptions): void {
  if (sound) tone(660, 160);
  if (vibrate) navigator.vibrate?.(200);
}

/** Two rising notes to invite the veterans into the discussion. */
export function veteransAlert({ sound, vibrate }: AlertOptions): void {
  if (sound) {
    tone(523, 150);
    tone(784, 220, 0.2);
  }
  if (vibrate) navigator.vibrate?.([150, 100, 200]);
}

/** Three loud beeps: time's up. */
export function timeUpAlert({ sound, vibrate }: AlertOptions): void {
  if (sound) [0, 0.35, 0.7].forEach((t) => tone(988, 260, t));
  if (vibrate) navigator.vibrate?.([400, 200, 400, 200, 400]);
}

/** A short, quiet click with a tiny buzz: the role wheel's ticker catching a peg. */
export function tick(): void {
  navigator.vibrate?.(6);
  if (!context || context.state !== 'running') return;
  const start = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'square';
  oscillator.frequency.value = 1700;
  gain.gain.setValueAtTime(0.08, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.025);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.04);
}
