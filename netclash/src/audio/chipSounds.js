// Layered battle chip sounds, built from tones and filtered noise.
import { beep, noise } from "./sound.js";

export function chipStartSound() {
  beep(520, 0.09, "square", 0.04, 2.2);
}
const fired = {
  cannon() {
    noise(0.28, 0.22, 900);
    beep(150, 0.3, "square", 0.1, 0.25);
  },
  airshot() {
    noise(0.22, 0.16, 2600, "bandpass");
    beep(300, 0.14, "sine", 0.06, 2.5);
  },
  vulcan1(i) {
    noise(0.07, 0.14, 3200, "highpass");
    beep(260 + i * 40, 0.07, "square", 0.06, 0.4);
  },
  spreader1() {
    noise(0.16, 0.14, 1600);
    beep(430, 0.2, "sawtooth", 0.07, 0.3);
  },
  minibomb() {
    beep(240, 0.25, "sine", 0.07, 2.4);
  },
  slash(pitch) {
    noise(0.16, 0.18, pitch, "bandpass");
    beep(pitch * 0.7, 0.12, "triangle", 0.07, 0.3);
  },
};
export function chipFireSound(id, index = 0) {
  if (id === "sword") fired.slash(1900);
  else if (id === "widesword") fired.slash(1300);
  else if (id === "longsword") fired.slash(2700);
  else fired[id]?.(index);
}
export function chipHitSound(damage, killed) {
  const heavy = damage >= 40;
  noise(heavy ? 0.18 : 0.08, heavy ? 0.22 : 0.12, heavy ? 1200 : 2400);
  beep(heavy ? 110 : 190, heavy ? 0.18 : 0.08, "square", 0.08, 0.4);
  if (killed)
    [880, 660, 440].forEach((f, i) =>
      setTimeout(() => beep(f, 0.09, "square", 0.05, 0.7), 60 + i * 55),
    );
}
export function explosionSound() {
  noise(0.5, 0.3, 600);
  beep(80, 0.45, "sawtooth", 0.12, 0.4);
}
