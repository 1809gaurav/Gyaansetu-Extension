export const MOTION = {
  SPEED: 4,
  COUNT_DESKTOP: 260,
  COUNT_MOBILE: 110,
  REPEL_RADIUS: 240,
  REPEL_FORCE: 1.2
};

export function particleCountForWidth(width) {
  return width <= 640 ? MOTION.COUNT_MOBILE : MOTION.COUNT_DESKTOP;
}

export function reduceParticleCount(current, averageFrameMs, minimum) {
  if (averageFrameMs <= 20 || current <= minimum) return current;
  return Math.max(minimum, Math.floor(current * 0.8));
}
