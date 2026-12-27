/** 공전과 자전을 현실의 몇 배로 돌리는지 계산한다. 화면과 무관한 순수 함수만 둔다. */
const DAY = 86400;
export const DAYS_PER_YEAR = 365.2422;

/** 움직이는 방식마다 알맞은 배속의 범위. 모두 0.5만 배(하루 17초)부터다. */
export const GEARS = {
  orbit: { min: 5000, max: 5000000, start: 75 },
  spin: { min: 5000, max: 100000, start: 60 },
  both: { min: 5000, max: 860000, start: 0 },
};

/** 슬라이더 눈금(0~100)을 배속으로 바꾼다. 유효숫자 두 자리로 맞춘다. */
export function speedAt(gear, step) {
  const { min, max } = GEARS[gear];
  return Number((min * Math.pow(max / min, step / 100)).toPrecision(2));
}

export function formatSpeed(speed) {
  return `현실의 ${Number((speed / 10000).toPrecision(2))}만 배`;
}

/** 밤낮이 1초에 세 번 넘게 바뀌는지. 이보다 빠른 번쩍임은 눈에 해로울 수 있다. */
export const flickers = (speed) => speed / DAY > 3;

const seconds = (s) => (s >= 60 ? `${Math.floor(Math.round(s) / 60)}분 ${Math.round(s) % 60}초` : s >= 10 ? `${Math.round(s)}초` : `${Number(s.toPrecision(2))}초`);
export const daySeconds = (speed) => seconds(DAY / speed);
export const yearSeconds = (speed) => seconds((DAY * DAYS_PER_YEAR) / speed);

/** 화면에서 seconds가 흐른 뒤의 지구 자리와 시각 */
export function advance({ orbitDeg, hour }, elapsed, speed, gear) {
  const days = (elapsed * speed) / DAY;
  return {
    orbitDeg: gear === "spin" ? orbitDeg : (orbitDeg + (days / DAYS_PER_YEAR) * 360) % 360,
    hour: gear === "orbit" ? hour : (hour + days * 24) % 24,
  };
}
