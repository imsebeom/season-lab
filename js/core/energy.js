/** 햇빛이 닿는 각도와 기온에 관한 계산. 화면과 무관한 순수 함수만 둔다. */
import { sunDirection, altitude } from "./astro.js";

const rad = (deg) => (deg * Math.PI) / 180;

/** 같은 넓이의 땅이 받는 빛의 양. 똑바로 비출 때를 1로 한다. */
export const lightShare = (altitudeDeg) => Math.max(0, Math.sin(rad(altitudeDeg)));

/** 반지름 r인 빛줄기가 땅에 닿는 넓이 */
export const litArea = (r, altitudeDeg) => (Math.PI * r * r) / Math.sin(rad(altitudeDeg));

/**
 * 맑은 봄날을 가정해 계산한 기온(℃). 땅이 데워진 뒤 공기가 데워지므로
 * 태양이 가장 높은 때보다 두 시간 남짓 늦게 가장 높아진다.
 */
export function airTemperature(hour) {
  const peak = 14.5;
  return 12 + 7 * Math.cos((((hour - peak + 24) % 24) / 24) * 2 * Math.PI);
}

/**
 * 태양광 발전판의 방향. tilt는 눕힌 상태에서 세운 각도,
 * azimuth는 남쪽에서 서쪽으로 돌린 각도다.
 */
export function panelNormal(tilt, azimuth = 0) {
  const flat = Math.sin(rad(tilt));
  return { east: -flat * Math.sin(rad(azimuth)), north: -flat * Math.cos(rad(azimuth)), up: Math.cos(rad(tilt)) };
}

/** 태양을 똑바로 바라보게 하는 방향 */
export function facingSun(orbitDeg, hour) {
  const s = sunDirection(orbitDeg, hour);
  return { tilt: 90 - Math.max(0, altitude(orbitDeg, hour)), azimuth: (Math.atan2(-s.east, -s.north) * 180) / Math.PI };
}

/** 발전량의 비율(0~1). 구름과 공기의 영향은 넣지 않는다. */
export function panelPower(orbitDeg, hour, { mode, tilt }) {
  const s = sunDirection(orbitDeg, hour);
  if (s.up <= 0) return 0;
  if (mode === "track") return 1;
  const n = panelNormal(mode === "flat" ? 0 : tilt);
  return Math.max(0, s.east * n.east + s.north * n.north + s.up * n.up);
}

/** 하루 동안의 발전량. 태양을 똑바로 바라본 1시간을 1로 센다. */
export function dailyPower(orbitDeg, panel) {
  const step = 0.05;
  let sum = 0;
  for (let h = step / 2; h < 24; h += step) sum += panelPower(orbitDeg, h, panel) * step;
  return sum;
}
