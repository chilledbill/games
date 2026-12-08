// The paused chip menu: pick any chips, any number, in any order.
import { $ } from "./dom.js";
import { chipRegistry, defaultLoadout } from "../config/chips.js";
import { cancelChip, setQueue, refillChips } from "../player/chips.js";

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
export function createChipMenu(game) {
  const root = $("chips");
  const damageText = (id) => {
    const chip = game.tuning.chips[id];
    return chip.shots > 1 ? `${chip.damage}×${chip.shots}` : `${chip.damage}`;
  };
  function button(text, key, onclick, label) {
    const node = el("button", { type: "button", textContent: text });
    node.dataset.key = key;
    if (label) node.setAttribute("aria-label", label);
    node.onclick = (e) => {
      onclick();
      render(key);
      // Taps release focus; controller and keyboard keep their place.
      if (e.detail > 0) document.activeElement?.blur();
    };
    return node;
  }
  const edit = (change) => {
    const ids = [...game.chips.queue];
    change(ids);
    setQueue(game, ids);
  };
  const swap = (i, j) =>
    edit((ids) => {
      if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
    });

  function render(focusKey) {
    const scroll = root.querySelector(".queue")?.scrollTop ?? 0;
    const queue = game.chips.queue;
    const add = el(
      "div",
      { className: "chipGrid" },
      ...[...chipRegistry.values()].map(({ id, name }) => {
        const node = button(
          name,
          "add-" + id,
          () => edit((ids) => ids.push(id)),
          `Add ${name}`,
        );
        node.append(el("small", { textContent: damageText(id) }));
        return node;
      }),
    );
    const rows = queue.map((id, i) => {
      const { name } = chipRegistry.get(id);
      return el(
        "li",
        {},
        el("span", { textContent: `${i + 1}. ${name}` }),
        button("▲", "up-" + i, () => swap(i, i - 1), `Move ${i + 1} earlier`),
        button("▼", "down-" + i, () => swap(i, i + 1), `Move ${i + 1} later`),
        button(
          "✕",
          "remove-" + i,
          () => edit((ids) => ids.splice(i, 1)),
          `Remove ${i + 1}`,
        ),
      );
    });
    const list = el(
      "ol",
      { className: "queue" },
      ...(rows.length
        ? rows
        : [el("li", { textContent: "Empty. Add chips or refill." })]),
    );
    root.replaceChildren(
      el(
        "div",
        { className: "chipCard" },
        el("h2", { textContent: "BATTLE CHIPS · paused" }),
        el(
          "div",
          { className: "chipColumns" },
          el(
            "section",
            {},
            el("h3", { textContent: "Add to queue" }),
            add,
          ),
          el(
            "section",
            {},
            el("h3", { textContent: `Activation order (${queue.length})` }),
            list,
          ),
        ),
        el(
          "div",
          { className: "chipActions" },
          button("Done", "done", () => setOpen(false)),
          button("Refill", "refill", () => refillChips(game)),
          button("All 8", "all", () => setQueue(game, defaultLoadout)),
          button("Clear", "clear", () => setQueue(game, [])),
        ),
      ),
    );
    list.scrollTop = scroll;
    if (focusKey) focus(find(focusKey) ?? fallback(focusKey));
  }
  const find = (key) => root.querySelector(`[data-key="${key}"]`);
  // After a row disappears, stay on the nearest one that remains.
  const fallback = (key) => {
    const [kind, index] = key.split("-");
    return find(`${kind}-${Number(index) - 1}`) ?? find("done");
  };
  function focus(node) {
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: "nearest" });
  }
  // D-pad movement follows the menu's structure, not screen positions, so
  // rows scrolled out of sight are reached in order.
  function navigate(dx, dy) {
    const adds = [...root.querySelectorAll(".chipGrid button")],
      rows = [...root.querySelectorAll(".queue li")]
        .map((li) => [...li.querySelectorAll("button")])
        .filter((row) => row.length),
      actions = [...root.querySelectorAll(".chipActions button")],
      stacked = innerHeight > innerWidth, // portrait puts the queue below
      current = document.activeElement,
      lastAdd = adds.length - 2;
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    const queued = (r, c) => rows[clamp(r, rows.length - 1)][c];
    const added = adds.indexOf(current),
      action = actions.indexOf(current),
      row = rows.findIndex((r) => r.includes(current));
    let next;
    if (added >= 0) {
      const r = added >> 1,
        c = added & 1;
      if (dx > 0 && c && !stacked && rows.length) next = queued(r, 0);
      else if (dx) next = adds[r * 2 + clamp(c + dx, 1)];
      else if (added + dy * 2 >= adds.length)
        next = stacked && rows.length ? queued(0, 0) : actions[c];
      else next = adds[added + dy * 2] ?? current;
    } else if (row >= 0) {
      const c = rows[row].indexOf(current);
      if (dx < 0 && !c && !stacked) next = adds[Math.min(row, 3) * 2 + 1];
      else if (dx) next = rows[row][clamp(c + dx, 2)];
      else if (row + dy >= rows.length) next = actions[stacked ? 0 : 2];
      else if (row + dy < 0) next = stacked ? adds[lastAdd] : current;
      else next = rows[row + dy][c];
    } else if (action >= 0) {
      if (dx) next = actions[clamp(action + dx, actions.length - 1)];
      else if (dy > 0) next = current;
      else if (rows.length && (stacked || action > 1))
        next = queued(rows.length - 1, 0);
      else next = adds[lastAdd + Math.min(action, 1)];
    }
    focus(next ?? find("done"));
  }
  function activate() {
    if (root.contains(document.activeElement)) document.activeElement.click();
    else focus(find("done"));
  }
  function setOpen(open) {
    if (open === !root.hidden) return;
    root.hidden = !open;
    game.paused = open;
    if (open) {
      cancelChip(game);
      render();
    } else document.activeElement?.blur();
  }
  return {
    root,
    setOpen,
    toggle: () => setOpen(root.hidden),
    navigate,
    activate,
    get open() {
      return !root.hidden;
    },
  };
}
