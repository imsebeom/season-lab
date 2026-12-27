/** 한옥의 치수와 처마 밑으로 들어오는 햇빛, 빗물의 계산. 길이 단위는 1m다. */
import { sunDirection } from "./astro.js";

export const HANOK = {
  depth: 4.6, // 앞뒤 기둥 사이
  width: 9.6,
  overhang: 1.25, // 기둥 밖으로 나온 처마
  floor: 0.85,
  eave: 3.27, // 처마 끝 아랫면의 높이
};
const DROP = HANOK.eave - HANOK.floor;
export const RAIN_SLANT = 25; // 바람에 비스듬히 날리는 빗줄기가 연직선과 이루는 각
const rad = (d) => (d * Math.PI) / 180;
const clamp = (x) => Math.min(HANOK.depth, Math.max(0, x));

/** facing은 집이 보는 방향이다. 남 0, 서 90, 북 180, 동 -90 */
export const frontOf = (facing) => ({ north: -Math.cos(rad(facing)), east: -Math.sin(rad(facing)) });

/** 처마 끝을 스친 햇빛이 방바닥에 닿는 길이. 앞 기둥 줄부터 잰다. */
export function roomSun(orbitDeg, hour, { overhang = HANOK.overhang, facing = 0 } = {}) {
  const s = sunDirection(orbitDeg, hour);
  const f = frontOf(facing);
  const toward = s.north * f.north + s.east * f.east; // 햇빛이 집 앞쪽에서 오는 정도
  if (s.up <= 0.01 || toward <= 0) return 0;
  return clamp((DROP * toward) / s.up - overhang);
}

export const sunIntoRoom = (altitudeDeg) => (altitudeDeg <= 0 ? 0 : clamp(DROP / Math.tan(rad(altitudeDeg)) - HANOK.overhang));

/** 태양이 집 앞쪽에 있는지 */
export function facesSun(orbitDeg, hour, facing) {
  const s = sunDirection(orbitDeg, hour);
  const f = frontOf(facing);
  return s.north * f.north + s.east * f.east > 0.01;
}

/** 비스듬히 날린 빗물이 앞 기둥 줄 안으로 들이치는 길이 */
export const rainIntoRoom = (overhang) => clamp(DROP * Math.tan(rad(RAIN_SLANT)) - overhang);

/** 하루 가운데 방에 햇빛이 드는 시간 */
export function sunnyHours(orbitDeg, house) {
  let n = 0;
  for (let m = 0; m < 24 * 60; m += 5) if (roomSun(orbitDeg, m / 60, house) > 0.05) n++;
  return n / 12;
}

/**
 * 처마 끝을 스친 햇빛이나 빗물이 닿는 곳. front는 집 가운데에서 앞쪽으로 잰 거리, y는 높이다.
 * toward와 up은 빛이 오는 방향의 앞쪽, 위쪽 성분이다. 집 뒤에서 오는 빛은 지붕에 막혀 null이다.
 */
export function landing({ toward, up, overhang }) {
  if (toward < 0.01 || up < 0.01) return null;
  const { depth, floor, eave } = HANOK;
  const tip = depth / 2 + overhang;
  const at = (y) => tip - ((eave - y) * toward) / up;
  if (at(floor) < -depth / 2) return { front: -depth / 2, y: eave - ((tip + depth / 2) * up) / toward, inside: true };
  if (at(floor) < depth / 2) return { front: at(floor), y: floor, inside: true };
  // 마루에 닿지 않으면 기단이나 마당에 떨어진다
  return at(0.45) <= depth / 2 + 1.3 ? { front: at(0.45), y: 0.45, inside: false } : { front: at(0), y: 0, inside: false };
}
