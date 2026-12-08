// Over Bluetooth the 8BitDo Ultimate 2C sends X as button 3 and (by the same
// shift) Y as button 4. Other pads, and its 2.4G receiver (301c), are left alone.
export function isShiftedPad(g) {
  const id = g.id || "";
  if (/301c/i.test(id)) return false;
  if (/2dc8.*301b/i.test(id)) return true;
  return /ultimate 2c/i.test(id) && g.mapping !== "standard";
}
// Pressed states in standard-mapping order.
export function pressedButtons(g) {
  const down = Array.from(g.buttons, (b) => !!(b && b.pressed));
  if (!isShiftedPad(g)) return down;
  const out = down.slice();
  out[2] = !!down[3]; // X
  out[3] = !!down[4]; // Y
  out[4] = false;
  return out;
}
