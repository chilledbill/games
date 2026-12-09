/**
 * Sound effects. Everything is synthesised noise, so there are no audio files.
 * Browsers only allow audio after a user gesture, so `unlockAudio` is called
 * from input handlers and `playNoise` stays silent until then.
 */

let audioContext = null;

/**
 * Play a short burst of filtered noise.
 * @param {number} duration seconds
 * @param {number} filterFrequency low-pass cutoff in Hz (lower = duller thud)
 * @param {number} volume 0..1
 */
export function playNoise(duration, filterFrequency, volume) {
  if (!audioContext) {
    return;
  }
  const sampleCount = audioContext.sampleRate * duration;
  const buffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    // White noise that fades out linearly.
    samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  }
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start();
}

/** Create or resume the audio context. Call this from a click, tap or key press. */
export function unlockAudio() {
  try {
    audioContext = audioContext || new AudioContext();
    audioContext.resume();
  } catch (error) {
    // Audio is optional; the game stays silent if it is not available.
  }
}
