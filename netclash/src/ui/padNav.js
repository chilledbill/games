// Gamepad focus movement for the menu card and the lab drawer.
const selector = "button, input[type=range], input[type=checkbox], select";
const items = (root) =>
  [...root.querySelectorAll(selector)].filter(
    (el) => !el.disabled && el.getClientRects().length,
  );
function focus(el) {
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "nearest" });
}
export function move(root, step) {
  const list = items(root),
    at = list.indexOf(document.activeElement);
  if (at < 0) return focus(list[0]);
  focus(list[(at + step + list.length) % list.length]);
}
export function adjust(step) {
  const el = document.activeElement;
  if (el?.type === "range") {
    step > 0 ? el.stepUp() : el.stepDown();
    el.dispatchEvent(new Event("input", { bubbles: true }));
  } else if (el?.tagName === "SELECT") {
    const next = el.selectedIndex + step;
    if (next < 0 || next >= el.options.length) return;
    el.selectedIndex = next;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
// Shows the default choice on a menu card before the first press.
export function ensure(root) {
  const list = items(root);
  if (!list.includes(document.activeElement)) focus(list[0]);
}
export function activate(root) {
  const list = items(root);
  if (!list.includes(document.activeElement)) return focus(list[0]);
  document.activeElement.click();
}
