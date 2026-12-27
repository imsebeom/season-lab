import test from "node:test";
import assert from "node:assert/strict";
import { HANOK, landing, rainIntoRoom, roomSun, sunIntoRoom, sunnyHours } from "../js/core/house.js";
import { altitude, noonAltitude, sunDirection } from "../js/core/astro.js";

const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);
const [SUMMER, WINTER] = [90, 270];

test("정오에는 남중 고도로 구한 값과 같다", () => {
  for (const o of [0, 90, 180, 270]) near(roomSun(o, 12), sunIntoRoom(noonAltitude(o)));
});

test("처마는 여름 햇빛을 막고 겨울 햇빛을 들인다", () => {
  assert.equal(roomSun(SUMMER, 12), 0);
  assert.ok(roomSun(WINTER, 12) > 2.5);
  assert.ok(roomSun(SUMMER, 12, { overhang: 0 }) > 0.4);
  assert.ok(roomSun(WINTER, 12, { overhang: 2.5 }) < roomSun(WINTER, 12));
});

test("남향집은 겨울에 햇빛이 가장 오래, 여름에 가장 짧게 든다", () => {
  const hours = (o) => [0, -90, 90, 180].map((facing) => sunnyHours(o, { facing }));
  const [ws, we, ww, wn] = hours(WINTER);
  const [ss, se, sw] = hours(SUMMER);
  assert.ok(ws > we && ws > ww && ws > wn);
  assert.ok(ss < se && ss < sw);
  near(we, ww, 0.1);
});

test("처마가 짧으면 비가 들이친다", () => {
  assert.ok(rainIntoRoom(0) > 1);
  assert.equal(rainIntoRoom(HANOK.overhang), 0);
});

test("봄에는 방에 드는 길이가 그대로여도 태양 고도는 달라진다", () => {
  near(roomSun(0, 9), roomSun(0, 12), 0.02);
  assert.ok(altitude(0, 12) - altitude(0, 9) > 15);
});

test("그림에서 햇빛이 닿는 곳이 계산한 길이와 같다", () => {
  for (const o of [0, 270]) for (const h of [9, 12, 15]) {
    const s = sunDirection(o, h);
    const spot = landing({ toward: -s.north, up: s.up, overhang: HANOK.overhang });
    near(HANOK.depth / 2 - spot.front, roomSun(o, h));
  }
  assert.equal(landing({ toward: -0.2, up: 0.5, overhang: 1 }), null);
});
