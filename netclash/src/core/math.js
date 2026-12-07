export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
