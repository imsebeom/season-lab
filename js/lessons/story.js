/** 1차시. 같은 마을의 네 계절을 둘러보며 달라지는 것을 찾는다. */
import { VillageView } from "../core/village.js";
import { altitude, dayLength, noonAltitude, shadowLength, formatHour, formatDuration, TILT } from "../core/astro.js";
import { lineChart } from "../core/charts.js";
import { buildLab, canvas, openScenes, rangeField, run, seasonAt, seasonSlider, SEASONS, viewTools, VILLAGE_MODES } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const state = { orbitDeg: 0, hour: 12, tiltDeg: TILT };
const note = openNote("story", { look: {} });
let playing = false;
const nearest = () => seasonAt(state.orbitDeg);

const LOOK = [
  { key: "tree", name: "나무", options: ["꽃이 핀다", "잎이 짙은 초록이다", "잎이 물들고 떨어진다", "가지만 남는다"] },
  { key: "field", name: "논", options: ["물을 대고 모를 심는다", "벼가 푸르게 자란다", "벼가 누렇게 익는다", "눈이 덮인다"] },
];

const chart = h("div", { class: "side-chart" });
const orbit = seasonSlider({
  onInput: (v) => {
    setPlaying(false);
    state.orbitDeg = v;
    update();
  },
  action: { id: "play", text: "한 해 보내기", onclick: () => setPlaying(!playing) },
});
const hour = rangeField({
  id: "hour", name: "시각", min: 5, max: 19.5, step: 0.25, value: 12, format: formatHour, wide: true,
  onInput: (v) => {
    state.hour = v;
    update();
  },
  action: { id: "noon", text: "정오로", onclick: () => { state.hour = 12; update(); } },
});

const el = canvas();
const lab = buildLab({
  id: "story",
  main: { name: "마을 보기", label: "계절이 바뀌는 마을", content: el, overlay: [viewTools(() => view, VILLAGE_MODES), h("p", { class: "note-scale dark" }, "집 앞의 흰 깃대는 높이가 4m예요. 그림자 길이를 비교해 봐요.")] },
  side: { name: "태양 높이", label: "하루 동안의 태양 고도 그래프", content: chart },
  readings: [["태양 고도", "alt"], ["깃대 그림자", "shadow"], ["낮의 길이", "day"]],
  controls: [orbit.el, hour.el],
});

const view = openScenes((q) => new VillageView(el, q));

function setPlaying(on) {
  playing = on;
  orbit.action.textContent = on ? "멈추기" : "한 해 보내기";
}

function update() {
  view.setState(state);
  const alt = altitude(state.orbitDeg, state.hour);
  const shadow = shadowLength(4, alt);
  lab.read("alt", alt > 0 ? `${alt.toFixed(1)}°` : "해가 진 뒤");
  lab.read("shadow", shadow === null || shadow > 60 ? "없음" : `${shadow.toFixed(1)}m`);
  lab.read("day", formatDuration(dayLength(state.orbitDeg)));
  orbit.set(state.orbitDeg);
  hour.set(state.hour);
  const curve = (o) => Array.from({ length: 57 }, (_, i) => [5 + i / 4, Math.max(0, altitude(o, 5 + i / 4))]);
  chart.replaceChildren(
    h("p", { class: "chart-name" }, "하루 동안의 태양 고도"),
    lineChart({
      title: "하루 동안의 태양 고도",
      height: 230,
      x: { min: 5, max: 19, ticks: [[6, "6시"], [9, "9시"], [12, "정오"], [15, "15시"], [18, "18시"]] },
      y: { min: 0, max: 90, ticks: [0, 30, 60, 90], unit: "°" },
      legend: false,
      series: [
        ...SEASONS.filter((s) => s.id !== "autumn").map((s) => ({ name: s.name, color: "#c4d2e8", points: curve(s.orbit), dots: false })),
        { name: "지금", color: nearest()?.color ?? "#14264f", points: curve(state.orbitDeg), dots: false },
      ],
      cursor: { x: Math.min(19, Math.max(5, state.hour)), y: Math.max(0, alt) },
    }),
  );
}

const count = () => SEASONS.reduce((n, s) => n + LOOK.filter((l) => note.look[`${s.id}:${l.key}`] !== undefined).length, 0);

function observe(n) {
  const s = nearest();
  if (!s) return [h("p", { class: "message bad" }, "계절 눈금에서 봄, 여름, 가을, 겨울 가운데 하나를 골라요.")];
  return [
    h("h3", { style: `color: ${s.color}` }, `지금은 ${s.name}`),
    LOOK.map((l) =>
      h(
        "p",
        { class: "sentence" },
        `${l.name}: `,
        h(
          "select",
          {
            class: "blank",
            "aria-label": `${s.name}의 ${l.name}`,
            onchange: (e) => {
              const v = e.target.value === "" ? undefined : Number(e.target.value);
              note.look[`${s.id}:${l.key}`] = v;
              note.record[s.id] = { alt: noonAltitude(s.orbit), shadow: shadowLength(4, noonAltitude(s.orbit)) };
              note.save();
              n.refresh();
            },
          },
          h("option", { value: "" }, "고르기"),
          l.options.map((t, i) => h("option", { value: i, selected: note.look[`${s.id}:${l.key}`] === i }, t)),
        ),
      ),
    ),
  ];
}

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "계절이 바뀌면 무엇이 달라질까요?",
    text: "같은 자리에서 본 마을이에요. 낮 12시에 태양이 가장 높이 뜨는 계절은 언제일지 예상해 봐요.",
    options: ["봄", "여름", "가을", "겨울"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "계절마다 마을 둘러보기"),
      h("p", {}, "계절을 옮기며 나무와 논이 어떤 모습인지 고르고, 정오에 깃대 그림자의 길이도 살펴봐요. 장면 위의 「태양 보기」를 누르면 마당에 서서 태양을 올려다볼 수 있어요."),
      observe(n),
      h("p", { class: "message good", role: "status" }, `${count()}칸을 채웠어요. 모두 8칸이에요.`),
      count() === 8 && button("관찰한 것 모아 보기", () => n.go(2)),
    ],
  },
  {
    name: "기록",
    build: (n) => {
      const cell = (s, l) => {
        const v = note.look[`${s.id}:${l.key}`];
        return v === undefined ? "" : l.options[v];
      };
      const wrong = SEASONS.filter((s, i) => LOOK.some((l) => note.look[`${s.id}:${l.key}`] !== undefined && note.look[`${s.id}:${l.key}`] !== i));
      return [
        h("h2", {}, "계절마다 달라진 것"),
        recordTable(
          ["계절", "나무", "논", "정오의 태양 고도", "깃대 그림자"],
          SEASONS.map((s) => {
            const r = note.record[s.id];
            return [s.name, cell(s, LOOK[0]), cell(s, LOOK[1]), r && `${r.alt.toFixed(1)}°`, r && `${r.shadow.toFixed(1)}m`];
          }),
        ),
        wrong.length > 0 && h("p", { class: "message bad" }, `${wrong.map((s) => s.name).join(", ")}의 모습을 다시 살펴봐요.`),
        count() < 8
          ? button("더 둘러보기", () => n.go(1))
          : [h("p", {}, "식물의 모습만 달라진 것이 아니라 정오의 태양 고도와 그림자 길이도 계절마다 달라요. 이 단원에서는 그 까닭을 찾아요."), button("정리하기", () => n.go(3))],
      ];
    },
  },
  wrapPage(note, {
    id: "story",
    title: "계절에 따라 달라지는 것",
    parts: [
      "정오의 태양 고도는 ",
      { options: ["여름", "겨울"], answer: "여름" },
      "에 가장 높고, 깃대의 그림자는 ",
      { options: ["여름", "겨울"], answer: "겨울" },
      "에 가장 길어요. 낮의 길이는 여름에 ",
      { options: ["길고", "짧고"], answer: "길고" },
      " 겨울에 ",
      { options: ["길어요", "짧아요"], answer: "짧아요" },
      ".",
    ],
    quiz: [
      { text: "정오의 태양 고도는 일 년 내내 같아요.", answer: false, why: "이 마을에서는 여름에 76.5°, 겨울에 29.5°였어요." },
      { text: "태양 고도가 낮은 계절일수록 정오의 그림자가 길어요.", answer: true, why: "겨울 정오의 깃대 그림자는 약 7.1m로 여름의 1.0m보다 훨씬 길었어요." },
    ],
  }),
]);

run({
  views: [view],
  update,
  tick: (dt) => {
    if (!playing) return;
    const before = nearest()?.id;
    state.orbitDeg = (state.orbitDeg + dt * 15) % 360;
    update();
    if (notebook.index === 1 && before !== nearest()?.id) notebook.refresh();
  },
});
for (const e of ["change", "click"]) document.querySelector(".controls").addEventListener(e, () => notebook.index === 1 && notebook.refresh());
