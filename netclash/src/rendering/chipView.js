// Landing markers for MiniBomb: the one being aimed and those in the air.
import { T, scene, flat } from "./scene.js";
import { drop } from "./effects.js";
import { aimTarget } from "../player/chips.js";

const markers = [];
function marker(i) {
  if (!markers[i]) {
    const group = new T.Group();
    const disc = new T.Mesh(new T.CircleGeometry(1, 40), flat(0xffd24a, 0.22));
    const ring = new T.Mesh(
      new T.RingGeometry(0.92, 1, 40),
      flat(0xffd24a, 0.95),
    );
    disc.rotation.x = ring.rotation.x = -Math.PI / 2;
    group.add(disc, ring);
    scene.add(group);
    markers[i] = group;
  }
  return markers[i];
}
export function drawChipMarkers(game) {
  const spots = [];
  const { aim } = game.player;
  if (aim?.active)
    spots.push([aimTarget(game, aim), game.tuning.chips[aim.id].blastRadius]);
  for (const shot of game.shots)
    if (!shot.destroyed && shot.flight.target)
      spots.push([shot.flight.target, shot.flight.attack.blastRadius]);
  spots.forEach(([at, radius], i) => {
    const group = marker(i);
    group.visible = true;
    group.position.set(at.x, 0.09, at.z);
    group.scale.setScalar(radius);
  });
  for (let i = spots.length; i < markers.length; i++) markers[i].visible = false;
}
export function clearChipMarkers() {
  for (const group of markers.splice(0)) drop(group);
}
