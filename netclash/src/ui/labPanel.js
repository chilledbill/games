import { $ } from "./dom.js";
import {
  playerGroups,
  enemyParams,
  chipParams,
  speedSetting,
  arenaSettings,
} from "../lab/params.js";
import {
  spawnEnemies,
  loadPreset,
  clearEncounter,
  resetEncounter,
  restoreHealth,
  resizeArena,
  applyTuning,
  resetDefaults,
  fightBoss,
  setBossPhase,
  forceBossAttack,
  repairGround,
  BOSS,
} from "../lab/actions.js";
import { ATTACKS, ATTACK_NAMES } from "../enemies/behaviors/ballast.js";
import { exportConfig, importConfig } from "../lab/configFile.js";
import { registry } from "../enemies/registry.js";
import { presets } from "../config/encounters.js";
import { chipRegistry } from "../config/chips.js";

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, onclick, className = "") =>
  el("button", { type: "button", textContent: text, onclick, className });
const title = (text) => el("h3", { textContent: text });
const name = (id) =>
  registry.get(id)?.label ?? id[0].toUpperCase() + id.slice(1);
const format = (v) => String(Math.round(v * 100) / 100);

export function createLabPanel(game, { onToggle, notify, openChips }) {
  const root = $("lab");
  const refreshers = [];
  let enemyId = [...registry.keys()][0],
    count = 1,
    chipId = [...chipRegistry.keys()][0],
    tab = "Test";

  function slider(spec, get, set) {
    const output = el("output"),
      input = el("input", {
        type: "range",
        min: spec.min,
        max: spec.max,
        step: spec.step,
      });
    input.setAttribute("aria-label", spec.label);
    input.dataset.key = spec.key;
    const show = () => {
      input.value = get();
      output.textContent = format(get());
    };
    // Release a dragged slider so arrow keys go back to movement.
    input.onpointerup = () => input.blur();
    input.oninput = () => {
      set(Number(input.value));
      output.textContent = format(Number(input.value));
    };
    refreshers.push(show);
    show();
    return el(
      "label",
      { className: "row" },
      el("span", { textContent: spec.label }),
      output,
      input,
    );
  }
  function toggle(label, get, set) {
    const input = el("input", { type: "checkbox" });
    input.onchange = () => set(input.checked);
    const show = () => (input.checked = get());
    refreshers.push(show);
    show();
    return el("label", { className: "check" }, input, label);
  }
  const flag = (label, field) =>
    toggle(
      label,
      () => game.lab[field],
      (v) => (game.lab[field] = v),
    );
  function param(spec) {
    const set = (v) => {
      spec.set(game.lab.tuning, v);
      applyTuning(game);
    };
    return spec.type === "toggle"
      ? toggle(spec.label, () => spec.get(game.lab.tuning), set)
      : slider(spec, () => spec.get(game.lab.tuning), set);
  }

  function testTab() {
    const counts = el("select");
    counts.setAttribute("aria-label", "Spawn count");
    for (const n of [1, 2, 3, 5, 8])
      counts.append(el("option", { value: n, textContent: `${n} at a time` }));
    counts.value = count;
    counts.onchange = () => (count = Number(counts.value));
    const spawn = (ids) => {
      let added = 0;
      for (const id of ids) added += spawnEnemies(game, id, count);
      if (added < ids.length * count) notify("ENEMY LIMIT");
    };
    const regular = [...registry.keys()].filter((id) => !registry.get(id).boss);
    return [
      title("Boss: " + name(BOSS)),
      el(
        "div",
        { className: "grid" },
        button("Fight " + name(BOSS), () => fightBoss(game)),
        ...[1, 2, 3].map((n) => button("Phase " + n, () => setBossPhase(game, n))),
        ...ATTACKS.map((id) =>
          button(ATTACK_NAMES[id], () => forceBossAttack(game, id)),
        ),
        button("Repair ground", () => repairGround(game)),
      ),
      param(
        enemyParams(BOSS, game.lab.tuning.enemies[BOSS]).find((p) =>
          p.key.endsWith(".autoAttack"),
        ),
      ),
      title("Preset fights"),
      el(
        "div",
        { className: "grid" },
        ...presets.map((preset, i) =>
          button(`${i + 1}. ${preset.name}`, () => loadPreset(game, i)),
        ),
      ),
      title("Spawn"),
      counts,
      el(
        "div",
        { className: "grid" },
        ...regular.map((id) => button(`+ ${name(id)}`, () => spawn([id]))),
        button("+ One of each", () => spawn(regular)),
      ),
      title("Encounter"),
      el(
        "div",
        { className: "grid" },
        button("Reset encounter", () => resetEncounter(game)),
        button("Clear all", () => clearEncounter(game)),
        button("Restore health", () => restoreHealth(game)),
      ),
      flag("Invulnerable", "invulnerable"),
      flag("Pause enemy AI", "aiPaused"),
      flag("Show hitboxes", "hitboxes"),
      flag("Show enemy states", "states"),
      title("World"),
      slider(
        speedSetting,
        () => game.lab.speed,
        (v) => (game.lab.speed = v),
      ),
      ...arenaSettings.map((s) =>
        slider(
          s,
          () => game.lab[s.field],
          (v) => {
            const size = { width: game.lab.width, depth: game.lab.depth };
            size[s.field] = v;
            resizeArena(game, size.width, size.depth);
          },
        ),
      ),
    ];
  }
  function playerTab() {
    return playerGroups.flatMap((g) => [
      title(g.title),
      ...g.params.map(param),
    ]);
  }
  function enemyTab() {
    const pick = el("select");
    pick.setAttribute("aria-label", "Enemy type");
    for (const id of registry.keys())
      pick.append(el("option", { value: id, textContent: name(id) }));
    pick.value = enemyId;
    pick.onchange = () => {
      enemyId = pick.value;
      render();
      root.querySelector("select").focus({ preventScroll: true });
    };
    return [
      pick,
      el("p", {
        textContent:
          "Changes apply to spawned enemies too. Turn on hitboxes to see true reach.",
      }),
      ...enemyParams(enemyId, game.lab.tuning.enemies[enemyId]).map(param),
    ];
  }
  function chipTab() {
    const pick = el("select");
    pick.setAttribute("aria-label", "Chip");
    for (const { id, name: label } of chipRegistry.values())
      pick.append(el("option", { value: id, textContent: label }));
    pick.value = chipId;
    pick.onchange = () => {
      chipId = pick.value;
      render();
      root.querySelector("select").focus({ preventScroll: true });
    };
    return [
      button("Open chip menu", openChips),
      pick,
      el("p", {
        textContent: "Damage defaults are Battle Network 6's original values.",
      }),
      ...chipParams(chipId).map(param),
    ];
  }
  function dataTab() {
    const text = el("textarea", {
        rows: 8,
        spellcheck: false,
        placeholder: "Export fills this box. Paste a configuration to import.",
      }),
      status = el("p", { className: "status" });
    text.setAttribute("aria-label", "Configuration JSON");
    const say = (message) => (status.textContent = message);
    const load = (json) => {
      try {
        const { applied, adjusted } = importConfig(game, json);
        refresh();
        say(
          `Imported ${applied} values.` +
            (adjusted ? ` ${adjusted} were invalid or out of range.` : ""),
        );
      } catch (error) {
        say(error.message);
      }
    };
    const file = el("input", {
      type: "file",
      accept: ".json,application/json",
      hidden: true,
    });
    file.onchange = async () => {
      if (!file.files[0]) return;
      text.value = await file.files[0].text();
      load(text.value);
      file.value = "";
    };
    return [
      el(
        "div",
        { className: "grid" },
        button("Export", () => {
          text.value = exportConfig(game.lab);
          say("Exported. Copy or download it to keep it.");
        }),
        button("Copy", async () => {
          text.value ||= exportConfig(game.lab);
          try {
            await navigator.clipboard.writeText(text.value);
            say("Copied.");
          } catch {
            text.select();
            say("Copy blocked. The text is selected for you.");
          }
        }),
        button("Download", () => {
          const url = URL.createObjectURL(
            new Blob([exportConfig(game.lab)], { type: "application/json" }),
          );
          el("a", { href: url, download: "netclash-lab.json" }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }),
        button("Open file", () => file.click()),
        button("Import text", () => load(text.value)),
        button("Reset to defaults", () => {
          resetDefaults(game);
          refresh();
          say("Defaults restored.");
        }),
      ),
      text,
      status,
      file,
    ];
  }

  const tabs = {
    Test: testTab,
    Player: playerTab,
    Enemy: enemyTab,
    Chips: chipTab,
    Data: dataTab,
  };
  const body = el("div", { className: "body" }),
    bar = el(
      "nav",
      {},
      ...Object.keys(tabs).map((key) =>
        button(key, () => {
          tab = key;
          render();
        }),
      ),
      button("✕", () => setOpen(false)),
    );
  bar.lastChild.setAttribute("aria-label", "Close lab panel");
  root.append(bar, body);
  // Touch and mouse clicks release focus so Space and Enter stay game keys.
  root.addEventListener("click", (e) => {
    if (e.detail > 0) e.target.closest("button, input[type=checkbox]")?.blur();
  });

  function render() {
    refreshers.length = 0;
    body.replaceChildren(...tabs[tab]());
    body.scrollTop = 0;
    for (const b of bar.children)
      b.classList.toggle("active", b.textContent === tab);
  }
  function refresh() {
    for (const show of refreshers) show();
  }
  function setOpen(open) {
    root.hidden = !open;
    document.body.classList.toggle("lab-open", open);
    if (open) render();
    else document.activeElement?.blur();
    onToggle(open ? root : null);
  }
  return {
    root,
    setOpen,
    toggle: () => setOpen(root.hidden),
    get open() {
      return !root.hidden;
    },
  };
}
