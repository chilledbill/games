// Lab sliders every roster enemy shares.
export const commonParams = [
  { name: "health", label: "Health", path: "hp", min: 1, max: 1000, step: 1 },
  {
    name: "bodyRadius",
    label: "Body radius",
    path: "radius",
    min: 0.3,
    max: 1.5,
    step: 0.05,
  },
  {
    name: "knockbackResistance",
    label: "Knockback resist",
    path: "knockbackScale",
    type: "resistance",
    min: 0,
    max: 1,
    step: 0.05,
  },
  {
    name: "hitstun",
    label: "Hitstun s",
    path: "stagger",
    min: 0,
    max: 2,
    step: 0.05,
  },
];
const spec = (name, label, path, min, max, step, type) => ({
  name,
  label,
  path,
  min,
  max,
  step,
  type,
});
export { spec };
