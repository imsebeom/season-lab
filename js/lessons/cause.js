/** 8~9차시. 자전축을 기울인 채, 그리고 세운 채 공전시켜 남중 고도를 비교한다. */
import { SpaceView } from "../core/space-view.js";
import { GroundView } from "../core/ground-view.js";
import { altitude, noonAltitude, dayLength, shadowLength, formatHour, formatDuration, TILT } from "../core/astro.js";
import { advance, daySeconds, flickers, formatSpeed, GEARS, speedAt, yearSeconds } from "../core/motion.js";
import { lineChart } from "../core/charts.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, planMarks, rangeField, run, seasonAt, seasonSlider, SEASONS, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const motionText = {
  stop: () => "지구의 자리와 시각을 손으로 옮길 수 있어요.",
  orbit: () => `시각을 멈춰 둔 채 공전만 시켜요. 지금 속도에서는 한 해가 ${yearSeconds(speed())}예요.`,
  spin: () => `제자리에서 자전만 시켜요. 지금 속도에서는 하루가 ${daySeconds(speed())}예요.`,
  both: () => `실제처럼 한 해에 약 365번 자전해요. 하루가 ${daySeconds(speed())}, 한 해가 ${yearSeconds(speed())}예요. 지구가 한 바퀴 돌 때마다 땅에서도 하루가 지나요.${flickers(speed()) ? " 밤낮이 빠르게 번쩍여서 눈이 불편하면 속도를 낮춰요." : ""}`,
};

const state = { orbitDeg: 0, hour: 12, tiltDeg: TILT };
const note = openNote("cause", {});
let motion = "stop";
let gear = "both"; // 멈춰 있을 때는 마지막에 쓴 방식의 배속을 보여 준다
const steps = Object.fromEntries(Object.entries(GEARS).map(([g, { start }]) => [g, start]));
const speed = () => speedAt(gear, steps[gear]);
let glide = null;

// ── 조작 ──────────────────────────────────────────────
const axis = choiceField({ name: "자전축", options: [[TILT, "23.5° 기울이기"], [0, "곧게 세우기"]], value: TILT, attr: "tilt", onPick: (v) => { state.tiltDeg = v; update(); if (notebook.index === 1) notebook.refresh(); } });
const hour = rangeField({
  id: "hour", name: "시각", min: 0, max: 24, step: 0.25, value: 12, format: formatHour,
  onInput: (v) => setHour(v),
  action: { id: "noon", text: "정오로", onclick: () => setHour(12) },
});
const orbit = seasonSlider({ name: "지구의 자리", onInput: (v) => { setMotion("stop"); state.orbitDeg = v; update(); }, onJump: goTo });
const move = choiceField({ name: "움직이기", options: [["stop", "멈춤"], ["orbit", "공전"], ["spin", "자전"], ["both", "함께"]], value: "stop", attr: "motion", onPick: setMotion });
const pace = rangeField({ id: "speed", name: "속도", min: 0, max: 100, step: 5, value: steps[gear], format: () => formatSpeed(speed()), onInput: (v) => { steps[gear] = v; showSpeed(); } });
pace.el.classList.add("long-name");
const motionNote = h("p", { class: "field-note" });

const spaceCanvas = canvas();
const groundCanvas = canvas();
const labels = labelLayer();
const groundLabels = labelLayer();
const lab = buildLab({
  id: "cause",
  main: { name: "우주에서 보기", label: "우주에서 본 태양과 지구", content: spaceCanvas, overlay: [labels, viewTools(() => space, [["orbit", "전체"], ["top", "위에서"], ["earth", "지구 가까이"]]), h("p", { class: "note-scale" }, "실제 태양은 지름이 지구의 약 109배이고, 이 그림보다 훨씬 멀리 있어요.")] },
  side: {
    name: "땅에서 보기", label: "우리나라 땅에서 본 태양과 그림자", content: groundCanvas, split: true,
    overlay: [groundLabels, planMarks()],
  },
  readings: [["태양 고도", "alt"], ["그림자 길이", "shadow"], ["낮의 길이", "day"]],
  controls: [axis.el, hour.el, orbit.el, move.el, pace.el, motionNote],
});
const [space, ground] = openScenes((q) => [new SpaceView(spaceCanvas, labels, q), new GroundView(groundCanvas, q, groundLabels)]);

function setMotion(mode) {
  motion = mode;
  glide = null;
  if (mode !== "stop") gear = mode;
  move.set(mode);
  showSpeed();
  update();
}

function showSpeed() {
  pace.set(steps[gear]);
  motionNote.textContent = motionText[motion]();
}

function setHour(v) {
  setMotion("stop");
  state.hour = v;
  update();
}

function goTo(target) {
  setMotion("stop");
  const ahead = (target - state.orbitDeg + 360) % 360; // 늘 공전 방향으로만 옮긴다
  if (ahead === 0) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) state.orbitDeg = target;
  else glide = { from: state.orbitDeg, ahead, t: 0, span: 0.7 + ahead / 180 };
  update();
}

function update() {
  space.setState(state);
  // 하루가 빨리 지날 때 태양을 따라 돌면 어지러우므로 남쪽 하늘을 바라본 채 둔다
  ground.setState({ ...state, south: motion === "spin" || motion === "both" });
  const alt = altitude(state.orbitDeg, state.hour, state.tiltDeg);
  const shadow = shadowLength(10, alt);
  lab.read("alt", alt > 0 ? `${alt.toFixed(1)}°` : "해가 진 뒤");
  lab.read("shadow", shadow === null ? "없음" : shadow > 99 ? "1m 넘음" : `${shadow.toFixed(1)}cm`);
  lab.read("day", formatDuration(dayLength(state.orbitDeg, state.tiltDeg)));
  axis.set(state.tiltDeg);
  hour.set(state.hour);
  orbit.set(state.orbitDeg);
}

// ── 실험 노트 ─────────────────────────────────────────
const key = (tilt, id) => `${tilt}:${id}`;
const recorded = () => Object.keys(note.record).length;
const filled = (tilt) => SEASONS.filter((s) => note.record[key(tilt, s.id)]).length;

function recordHere(n) {
  const place = seasonAt(state.orbitDeg);
  if (!place || glide) return n.say("봄, 여름, 가을, 겨울 자리 가운데 한 곳에 지구를 놓은 다음 기록해요.", true);
  if (Math.abs(state.hour - 12) > 0.01) return n.say("남중 고도를 재려면 시각을 정오로 맞춰요. 시각 옆의 정오로 단추를 누르면 됩니다.", true);
  const alt = noonAltitude(place.orbit, state.tiltDeg);
  note.record[key(state.tiltDeg, place.id)] = { alt, shadow: shadowLength(10, alt) };
  note.save();
  n.say(`${place.name} 자리의 값을 적었어요.`);
}

const table = () =>
  recordTable(
    ["자전축", ...SEASONS.map((s) => s.name)],
    [[TILT, "기울여"], [0, "곧게"]].map(([tilt, name]) => [
      name,
      ...SEASONS.map((s) => {
        const r = note.record[key(tilt, s.id)];
        return r && [`${r.alt.toFixed(1)}°`, `${r.shadow.toFixed(1)}cm`];
      }),
    ]),
  );

const graph = () => {
  const line = (tilt) => SEASONS.map((s, i) => [i, note.record[key(tilt, s.id)]?.alt]).filter(([, v]) => v !== undefined);
  return lineChart({
    title: "네 자리의 남중 고도", height: 254, x: { labels: SEASONS.map((s) => s.name) }, y: { min: 0, max: 90, ticks: [0, 30, 60, 90], unit: "°" },
    series: [{ name: "곧게 세웠을 때", color: "#51628a", dash: "7 6", points: line(0) }, { name: "기울였을 때", color: "#c9551b", points: line(TILT) }],
  });
};

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "자전축이 곧게 서 있다면 어떻게 될까요?",
    text: "우리나라는 여름에 태양이 높이 뜨고 겨울에 낮게 떠요. 지구의 자전축이 기울어져 있지 않다면 여름과 겨울의 남중 고도는 어떨지 예상해 봐요.",
    options: ["지금처럼 여름에 더 높다", "여름과 겨울이 같다", "겨울에 더 높다"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "남중 고도 재기"),
      h(
        "p",
        {},
        filled(TILT) < 4
          ? "실제 지구처럼 자전축을 23.5° 기울이고 지구를 네 자리로 옮기면서, 정오의 태양 고도를 기록해요."
          : filled(0) < 4
            ? "이번에는 자전축을 곧게 세우고 네 자리를 다시 기록해요."
            : "여덟 칸을 모두 채웠어요. 기록을 비교해 볼까요?",
      ),
      recorded() < 8 ? button("지금 자리 기록하기", () => recordHere(n)) : button("기록 비교하기", () => n.go(2)),
      n.message(),
      table(),
    ],
  },
  {
    name: "기록",
    build: (n) =>
      recorded() < 8
        ? [h("h2", {}, "기록 비교하기"), h("p", {}, `실험에서 ${8 - recorded()}칸을 더 채우면 두 경우를 그래프로 비교할 수 있어요.`), graph(), button("실험으로 돌아가기", () => n.go(1))]
        : [
            h("h2", {}, "어느 쪽에서 남중 고도가 달라졌나요?"),
            graph(),
            h("p", {}, note.guess === 1 ? "예상한 대로 자전축을 곧게 세우면 여름과 겨울의 남중 고도가 같아요." : "예상과 달리 자전축을 곧게 세우면 여름과 겨울의 남중 고도가 같아요."),
            h("p", {}, "자전축을 기울이면 여름 자리에서 가장 높고 겨울 자리에서 가장 낮아요. 두 실험에서 다르게 한 것은 자전축의 기울기 하나뿐이에요."),
            button("까닭 정리하기", () => n.go(3)),
          ],
  },
  wrapPage(note, {
    id: "cause",
    title: "계절이 바뀌는 까닭",
    parts: [
      "지구의 자전축이 ",
      { options: ["곧게 선", "기울어진"], answer: "기울어진" },
      " 채 태양 둘레를 ",
      { options: ["자전", "공전"], answer: "공전" },
      "하기 때문에 계절에 따라 태양의 남중 고도가 달라져요. 남중 고도가 높은 여름에는 같은 넓이의 땅이 받는 태양 에너지가 ",
      { options: ["많고", "적고"], answer: "많고" },
      ", 낮의 길이도 ",
      { options: ["길어서", "짧아서"], answer: "길어서" },
      " 기온이 높아요.",
    ],
    quiz: [
      { text: "여름이 더운 까닭은 지구가 태양에 더 가까워지기 때문이에요.", answer: false, why: "지구가 태양에 가장 가까운 때는 1월 초예요. 그때 우리나라는 겨울이니 거리로는 계절을 설명할 수 없어요." },
      { text: "공전하는 동안 자전축이 기울어진 방향은 바뀌지 않아요.", answer: true, why: "전체 보기에서 네 자리의 자전축을 비교해 보면 모두 같은 쪽으로 기울어 있어요." },
      { text: "자전축이 곧게 서 있어도 공전만 하면 계절이 생겨요.", answer: false, why: "자전축을 곧게 세우고 잰 네 자리의 남중 고도는 모두 같았어요." },
    ],
  }),
]);

function tick(seconds) {
  if (glide) {
    glide.t = Math.min(1, glide.t + seconds / glide.span);
    const k = glide.t * glide.t * (3 - 2 * glide.t);
    state.orbitDeg = (glide.from + glide.ahead * k) % 360;
    if (glide.t === 1) glide = null;
  } else if (motion === "stop") return;
  if (motion !== "stop") Object.assign(state, advance(state, seconds, speed(), motion));
  update();
}

setMotion("stop");
run({ views: [space, ground], update, tick });
