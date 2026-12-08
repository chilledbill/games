// Receiver hooks run synchronously. A rejected hit has no health or impulse cost.
export function applyDamage(game, target, origin, attack, gain = false) {
  const receiver = target.receiver;
  if (target.destroyed || !receiver || target.health.current <= 0) return false;
  if (!receiver.accepts(target, game)) return false;
  const damage =
    receiver.resolveAmount?.(attack.damage, target, game) ?? attack.damage;
  if (damage <= 0) return false;

  target.health.damage(damage);
  const strength = attack.knockback ?? receiver.defaultKnockback ?? 0;
  target.motion.push(
    target.pose,
    origin,
    strength * (target.config?.knockbackScale ?? 1),
  );
  receiver.onHit(target, game, damage, gain, attack);
  if (!target.health.current) receiver.onDeath(target, game);
  return true;
}
