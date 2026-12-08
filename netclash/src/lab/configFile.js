import { createTuning } from "../config/tuning.js";
import { allParams, speedSetting, arenaSettings } from "./params.js";
import { resizeArena, applyTuning } from "./actions.js";

const FORMAT = "netclash-lab";
const round = (v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v);
function put(object, key, value) {
  const path = key.split("."),
    last = path.pop();
  for (const part of path) object = object[part] ??= {};
  object[last] = value;
}
const read = (object, key) =>
  key.split(".").reduce((o, part) => o?.[part], object);

export function exportConfig(lab) {
  const out = { format: FORMAT, version: 1 };
  for (const p of allParams(lab.tuning))
    put(out, p.key, round(p.get(lab.tuning)));
  for (const s of [speedSetting, ...arenaSettings])
    put(out, s.key, lab[s.field]);
  return JSON.stringify(out, null, 2);
}

// Values missing from the file return to default. Nothing changes if it is rejected.
export function importConfig(game, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That is not valid JSON.");
  }
  if (data?.format !== FORMAT || data.version !== 1)
    throw new Error("That is not a Netclash lab configuration.");
  const tuning = createTuning();
  const next = { speed: 1, width: 24, depth: 24 };
  let applied = 0,
    adjusted = 0;
  const accept = (spec, value) => {
    if (value === undefined) return undefined;
    if (spec.type === "toggle") {
      if (typeof value !== "boolean") return void adjusted++;
      applied++;
      return value;
    }
    if (typeof value !== "number" || !Number.isFinite(value))
      return void adjusted++;
    const clamped = Math.min(spec.max, Math.max(spec.min, value));
    if (Math.abs(clamped - value) > 1e-5) adjusted++;
    applied++;
    return clamped;
  };
  for (const p of allParams(tuning)) {
    const value = accept(p, read(data, p.key));
    if (value !== undefined) p.set(tuning, value);
  }
  for (const s of [speedSetting, ...arenaSettings]) {
    const value = accept(s, read(data, s.key));
    if (value !== undefined) next[s.field] = value;
  }
  game.lab.tuning = tuning;
  game.lab.speed = next.speed;
  resizeArena(game, next.width, next.depth);
  applyTuning(game);
  return { applied, adjusted };
}
