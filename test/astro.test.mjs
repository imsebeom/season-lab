import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../js/core/astro.js";

const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);

test("남중 고도가 교과서 계산값과 같다", () => {
  near(A.noonAltitude(0), 53);
  near(A.noonAltitude(90), 76.5);
  near(A.noonAltitude(180), 53);
  near(A.noonAltitude(270), 29.5);
});
test("자전축이 곧게 서면 네 자리의 남중 고도와 낮의 길이가 같다", () => {
  for (const o of [0, 90, 180, 270]) {
    near(A.noonAltitude(o, 0), 53);
    near(A.dayLength(o, 0), 12);
  }
});
test("정오에 태양은 정남쪽에 있고 고도가 가장 높다", () => {
  for (const o of [0, 90, 180, 270]) {
    const s = A.sunDirection(o, 12);
    near(s.east, 0, 1e-9);
    assert.ok(s.north < 0);
    for (const h of [9, 11, 13, 15]) assert.ok(A.altitude(o, h) < A.noonAltitude(o));
  }
});
test("아침에는 동쪽, 저녁에는 서쪽에 있다", () => {
  assert.ok(A.sunDirection(90, 8).east > 0);
  assert.ok(A.sunDirection(90, 16).east < 0);
});
test("여름 낮은 길고 겨울 낮은 짧다", () => {
  near(A.dayLength(90) + A.dayLength(270), 24);
  assert.ok(A.dayLength(90) > 14 && A.dayLength(270) < 10);
});
test("그림자 길이", () => {
  near(A.shadowLength(10, 45), 10);
  near(A.shadowLength(10, 29.5), 17.67);
  assert.equal(A.shadowLength(10, -3), null);
});
test("시각 표기", () => {
  assert.equal(A.formatHour(12), "12:00");
  assert.equal(A.formatHour(23.999), "00:00");
  assert.equal(A.formatDuration(14.55), "14시간 33분");
});
