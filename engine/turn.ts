// What everything that goes around is counted in.
export const TURN = 2 * Math.PI;
/** The place `r` from the middle and `z` above the ground, so far around from the front. */
export const placeAt = (
  turned: number,
  r: number,
  z: number,
): [x: number, y: number, z: number] => {
  const w = TURN * turned;
  return [r * Math.sin(w), -r * Math.cos(w), z];
};
export const fract = (x: number): number => x - Math.floor(x);
