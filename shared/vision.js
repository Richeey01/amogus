export const visionRadii = [65,95,125];
export const defaultVision = 95;

export function withinVision(observer, target, radius) {
  return Math.hypot(target.x-observer.x,target.y-observer.y) <= radius;
}
