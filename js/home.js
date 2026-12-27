/** 첫 화면. 네 계절이 천천히 바뀌는 마을과 차시 목록을 보여 준다. */
import { VillageView } from "./core/village.js";
import { LESSONS, lessonUrl } from "./core/lessons.js";
import { openScenes, run, SEASONS } from "./core/lab.js";
import { h } from "./core/notebook.js";
import { TILT } from "./core/astro.js";
import { LEVEL_NAMES, savedLevel, saveLevel } from "./core/quality.js";

document.querySelector("#lessons").append(
  ...LESSONS.map((l) =>
    h(
      "li",
      {},
      h("a", { href: lessonUrl(l.id, true) }, h("img", { src: `assets/thumbs/${l.id}.webp`, alt: "", width: 480, height: 270, loading: "lazy" }), h("div", {}, h("p", { class: "span" }, l.span), h("h3", {}, l.title), h("p", {}, l.ask))),
    ),
  ),
);

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const state = { orbitDeg: 0, hour: 10.5, tiltDeg: TILT };
let rest = 0; // 계절마다 잠시 머문다
let target = null;
const buttons = SEASONS.map((s) => h("button", { type: "button", onclick: () => { target = s.orbit; rest = 0; if (still) state.orbitDeg = s.orbit; update(); } }, s.name));
document.querySelector("#year").append(...buttons);

let quality;
const view = openScenes((q) => new VillageView(document.querySelector("#hero"), (quality = q), { camera: "hero", orbit: false }));

// 고른 화질은 이 기기에 남아 모든 차시에 쓰인다. 장면을 새로 만들어야 하므로 화면을 다시 연다
const saved = savedLevel();
document.querySelector("#quality").append(
  ...[null, 0, 1, 2].map((v) =>
    h("button", { type: "button", "data-quality": v ?? "auto", "aria-pressed": String(v === saved), onclick: () => { saveLevel(v); location.replace(location.pathname); } }, v === null ? (saved === null ? `자동(${quality.name})` : "자동") : LEVEL_NAMES[v]),
  ),
);

function update() {
  view.setState(state);
  const now = Math.round(state.orbitDeg / 90) % 4;
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === now)));
}

run({
  views: [view],
  update,
  watch: document.querySelector(".scene"),
  tick: (dt) => {
    if (still || document.hidden || scrollY > innerHeight) return;
    if (rest > 0) {
      rest -= dt;
      return;
    }
    const goal = target ?? (Math.floor(state.orbitDeg / 90 + 1e-6) * 90 + 90) % 360;
    const gap = (goal - state.orbitDeg + 360) % 360;
    const step = dt * (target === null ? 26 : 90);
    if (gap <= step) {
      state.orbitDeg = goal;
      rest = target === null ? 4 : 12;
      target = null;
    } else state.orbitDeg = (state.orbitDeg + step) % 360;
    update();
  },
});
