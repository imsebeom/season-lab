import test from "node:test";
import assert from "node:assert/strict";
import { airTemperature, dailyPower, facingSun, lightShare, litArea, panelPower } from "../js/core/energy.js";

const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);

test("고도가 낮으면 빛이 넓게 퍼지고 한 칸이 받는 빛은 줄어든다", () => {
  near(lightShare(90), 1);
  near(lightShare(30), 0.5);
  near(litArea(1, 30), 2 * Math.PI);
  for (const a of [20, 45, 76.5]) near(litArea(1.5, a) * lightShare(a), Math.PI * 2.25);
});

test("기온은 태양이 가장 높은 정오보다 늦게 가장 높다", () => {
  const hours = Array.from({ length: 97 }, (_, i) => i / 4);
  const hottest = hours.reduce((a, b) => (airTemperature(b) > airTemperature(a) ? b : a));
  near(hottest, 14.5);
});

test("정오에 태양을 똑바로 보는 각도는 90도에서 남중 고도를 뺀 값이다", () => {
  near(facingSun(0, 12).tilt, 37);
  near(facingSun(90, 12).tilt, 13.5);
  near(facingSun(270, 12).tilt, 60.5);
  near(panelPower(270, 12, { mode: "fixed", tilt: 60.5 }), 1);
});

test("오전에는 동쪽을, 오후에는 서쪽을 본다", () => {
  assert.ok(facingSun(0, 9).azimuth < 0);
  assert.ok(facingSun(0, 15).azimuth > 0);
});

test("어느 계절이든 태양을 따라 돌리면 하루 발전량이 가장 많다", () => {
  for (const o of [0, 90, 180, 270]) {
    const track = dailyPower(o, { mode: "track" });
    assert.ok(track > dailyPower(o, { mode: "fixed", tilt: 37 }));
    assert.ok(track > dailyPower(o, { mode: "flat" }));
  }
  assert.ok(dailyPower(270, { mode: "fixed", tilt: 37 }) > dailyPower(270, { mode: "flat" }));
});
