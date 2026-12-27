/**
 * 태양의 고도, 그림자, 낮의 길이를 계산한다. 화면과 무관한 순수 함수만 둔다.
 *
 * 공전 위치(orbitDeg)는 춘분을 0도로 하고 북극 위에서 볼 때 반시계로 센다.
 *   0 봄(춘분), 90 여름(하지), 180 가을(추분), 270 겨울(동지)
 */

/** 관측 지점의 위도. 초등 수업에서 우리나라를 대표해 쓰는 북위 37도로 둔다. */
export const LATITUDE = 37;
export const LONGITUDE = 127;
export const TILT = 23.5;

const rad = (deg) => (deg * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 태양이 머리 위에 오는 위도(적위). 자전축이 곧게 서 있으면 늘 0이다. */
export function declination(orbitDeg, tilt = TILT) {
  return deg(Math.asin(Math.sin(rad(tilt)) * Math.sin(rad(orbitDeg))));
}

/** 관측자가 보는 태양의 방향. east, north, up 성분의 단위 벡터다. */
export function sunDirection(orbitDeg, hour, tilt = TILT, latitude = LATITUDE) {
  const d = rad(declination(orbitDeg, tilt));
  const h = rad((hour - 12) * 15);
  const p = rad(latitude);
  return {
    east: -Math.cos(d) * Math.sin(h),
    north: Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(h) * Math.sin(p),
    up: Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(h) * Math.cos(p),
  };
}

export function altitude(orbitDeg, hour, tilt = TILT, latitude = LATITUDE) {
  return deg(Math.asin(clamp(sunDirection(orbitDeg, hour, tilt, latitude).up, -1, 1)));
}

/** 하루 가운데 태양이 가장 높을 때의 고도 */
export function noonAltitude(orbitDeg, tilt = TILT, latitude = LATITUDE) {
  return altitude(orbitDeg, 12, tilt, latitude);
}

/** 낮의 길이(시간). 대기의 굴절과 태양의 크기는 넣지 않은 값이다. */
export function dayLength(orbitDeg, tilt = TILT, latitude = LATITUDE) {
  const x = -Math.tan(rad(latitude)) * Math.tan(rad(declination(orbitDeg, tilt)));
  return (2 * deg(Math.acos(clamp(x, -1, 1)))) / 15;
}

/** 막대 그림자의 길이. 태양이 지평선 아래면 null이다. */
export function shadowLength(stick, altitudeDeg) {
  if (altitudeDeg <= 0.5) return null;
  return stick / Math.tan(rad(altitudeDeg));
}

export function formatHour(hour) {
  const total = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function formatDuration(hours) {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}시간 ${total % 60}분`;
}
