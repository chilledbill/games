import {
  playerStats,
  sword,
  combo,
  dash,
  burst,
  blaster,
  rules,
} from "./player.js";
import { registry } from "../enemies/registry.js";
// A private, editable copy of every balance value used by one encounter.
export function createTuning() {
  return structuredClone({
    player: playerStats,
    sword,
    combo,
    dash,
    burst,
    blaster,
    rules,
    enemies: Object.fromEntries(
      [...registry].map(([id, def]) => [id, def.config]),
    ),
  });
}
