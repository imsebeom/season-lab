import test from "node:test";
import assert from "node:assert/strict";
import { advance, daySeconds, DAYS_PER_YEAR, flickers, formatSpeed, GEARS, speedAt, yearSeconds } from "../js/core/motion.js";

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);

test("함께 움직이면 자전과 공전이 실제와 같은 비율이다", () => {
  const s = advance({ orbitDeg: 0, hour: 0 }, 0.01, 432000, "both"); // 0.05일
  near(s.hour, 1.2);
  near(s.orbitDeg, (0.05 / DAYS_PER_YEAR) * 360);
});

test("공전만, 자전만 움직인다", () => {
  assert.equal(advance({ orbitDeg: 10, hour: 5 }, 1, 900000, "orbit").hour, 5);
  assert.equal(advance({ orbitDeg: 10, hour: 5 }, 1, 9000, "spin").orbitDeg, 10);
});

test("배속을 화면에서 걸리는 시간과 함께 적는다", () => {
  assert.equal(formatSpeed(430000), "현실의 43만 배");
  assert.equal(formatSpeed(29000), "현실의 2.9만 배");
  assert.equal(formatSpeed(5000), "현실의 0.5만 배");
  assert.equal(daySeconds(432000), "0.2초");
  assert.equal(yearSeconds(432000), "1분 13초");
});

test("어느 방식이든 가장 느린 속도는 현실의 0.5만 배다", () => {
  for (const g of Object.keys(GEARS)) assert.equal(speedAt(g, 0), 5000);
});

test("슬라이더 양 끝은 정한 범위와 같고, 함께 돌 때 1초에 열 번을 넘지 않는다", () => {
  for (const g of Object.keys(GEARS)) assert.ok(speedAt(g, 0) < speedAt(g, 50) && speedAt(g, 50) < speedAt(g, 100));
  assert.ok(speedAt("both", 100) / 86400 <= 10);
});

test("함께 돌 때 시작 속도에서는 밤낮이 번쩍이지 않고, 가장 빠를 때는 안내한다", () => {
  assert.equal(flickers(speedAt("both", GEARS.both.start)), false);
  assert.equal(flickers(speedAt("both", 100)), true);
});
