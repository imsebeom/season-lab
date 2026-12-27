/** 12~13차시. 태양광 발전판의 방향을 바꾸며 발전량을 비교하고 단원을 정리한다. */
import { VillageView } from "../core/village.js";
import { altitude, formatHour, TILT } from "../core/astro.js";
import { dailyPower, facingSun, panelPower } from "../core/energy.js";
import { barChart, lineChart } from "../core/charts.js";
import { buildLab, canvas, choiceField, openScenes, rangeField, run, seasonAt, seasonField, SEASONS, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, quizList, recordTable, button, h } from "../core/notebook.js";
import { LESSONS, lessonUrl } from "../core/lessons.js";

const MODES = [["flat", "눕히기"], ["fixed", "남쪽 보기"], ["track", "태양 따라가기"]];
const state = { orbitDeg: 0, hour: 12, tiltDeg: TILT, mode: "flat", tilt: 37 };
const note = openNote("solar", { best: {} });
let playing = false;

const season = seasonField({ value: "spring", onPick: (id) => set({ orbitDeg: SEASONS.find((s) => s.id === id).orbit }) });
const mode = choiceField({ name: "발전판", options: MODES, value: "flat", attr: "mode", onPick: (v) => set({ mode: v }) });
const tilt = rangeField({ id: "tilt", name: "세운 각도", min: 0, max: 90, step: 1, value: 37, format: (v) => `${v}°`, onInput: (v) => set({ tilt: v, mode: "fixed" }) });
const hour = rangeField({
  id: "hour", name: "시각", min: 4, max: 20, step: 0.25, value: 12, format: formatHour,
  onInput: (v) => {
    setPlaying(false);
    set({ hour: v });
  },
  action: { id: "play", text: "하루 보내기", onclick: () => setPlaying(!playing) },
});

const el = canvas();
const chart = h("div", { class: "side-chart" });
const lab = buildLab({
  id: "solar",
  main: { name: "발전판", label: "마을에 세운 태양광 발전판", content: el, overlay: [viewTools(() => view, [["village", "발전판 보기"], ["sun", "태양 보기"]]), h("p", { class: "note-scale dark" }, "구름과 공기의 영향은 빼고 계산했어요.")] },
  side: { name: "발전량", label: "하루 동안의 발전량 그래프", content: chart },
  readings: [["태양 고도", "alt"], ["지금 발전량", "now"], ["하루 발전량", "day"]],
  controls: [season.el, mode.el, hour.el, tilt.el],
});
const view = openScenes((q) => new VillageView(el, q, { camera: "panel", panel: true }));

function set(change) {
  Object.assign(state, change);
  update();
}

function setPlaying(on) {
  playing = on;
  hour.action.textContent = on ? "멈추기" : "하루 보내기";
}

const curve = (m) => Array.from({ length: 65 }, (_, i) => [4 + i / 4, panelPower(state.orbitDeg, 4 + i / 4, { mode: m, tilt: state.tilt }) * 100]);

function update() {
  view.setState(state);
  const face = state.mode === "track" ? facingSun(state.orbitDeg, state.hour) : { tilt: state.mode === "flat" ? 0 : state.tilt, azimuth: 0 };
  view.setPanel(face.tilt, face.azimuth);
  const alt = altitude(state.orbitDeg, state.hour);
  const now = panelPower(state.orbitDeg, state.hour, state);
  lab.read("alt", alt > 0 ? `${alt.toFixed(1)}°` : "해가 진 뒤");
  lab.read("now", `${Math.round(now * 100)}%`);
  lab.read("day", `${dailyPower(state.orbitDeg, state).toFixed(1)}시간분`);
  season.set(seasonAt(state.orbitDeg).id);
  mode.set(state.mode);
  tilt.set(state.tilt);
  hour.set(state.hour);
  chart.replaceChildren(
    h("p", { class: "chart-name" }, `${MODES.find(([v]) => v === state.mode)[1]}: 시각별 발전량`),
    lineChart({
      title: "시각별 발전량", height: 220, legend: false,
      x: { min: 4, max: 20, ticks: [[6, "6시"], [9, "9시"], [12, "정오"], [15, "15시"], [18, "18시"]] },
      y: { min: 0, max: 100, ticks: [0, 50, 100], unit: "%" },
      series: [
        ...MODES.filter(([v]) => v !== state.mode).map(([v, name]) => ({ name, color: "#c4d2e8", points: curve(v), dots: false })),
        { name: "지금", color: "#c9551b", points: curve(state.mode), dots: false },
      ],
      cursor: { x: state.hour, y: now * 100 },
    }),
  );
}

const done = () => MODES.filter(([v]) => note.record[v] !== undefined).length;
const TRIES = SEASONS.filter((s) => s.id === "summer" || s.id === "winter");

const QUIZ = [
  { text: "태양 고도는 태양이 지표면과 이루는 각이에요.", answer: true, why: "막대 끝과 그림자 끝을 이은 실이 그림자와 이루는 각으로 쟀어요.", see: "measure" },
  { text: "하루 중 기온은 태양 고도가 가장 높은 바로 그때 가장 높아요.", answer: false, why: "땅과 공기가 데워지는 데 시간이 걸려 조금 뒤에 가장 높아요.", see: "day" },
  { text: "남중 고도가 높은 계절일수록 낮의 길이가 길어요.", answer: true, why: "태양이 지나가는 길이 길어지기 때문이에요.", see: "path" },
  { text: "태양이 비스듬히 비치면 같은 넓이의 땅이 받는 에너지가 많아져요.", answer: false, why: "빛이 넓게 퍼져 같은 넓이가 받는 에너지는 적어져요.", see: "energy" },
  { text: "계절이 바뀌는 까닭은 지구와 태양 사이의 거리가 달라지기 때문이에요.", answer: false, why: "자전축이 기울어진 채 공전해서 남중 고도와 낮의 길이가 달라지기 때문이에요.", see: "cause" },
  { text: "우리나라가 여름일 때 남반구에 있는 나라는 겨울이에요.", answer: true, why: "북반구가 태양 쪽으로 기울어져 있을 때 남반구는 반대쪽으로 기울어져 남중 고도가 낮아요.", see: "cause" },
];

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "발전판을 어떻게 놓을까요?",
    text: "태양광 발전기는 햇빛으로 전기를 만들어요. 봄날 하루 동안 전기를 가장 많이 만들려면 발전판을 어떻게 놓아야 할지 예상해 봐요.",
    options: ["땅에 눕혀 둔다", "남쪽을 보게 비스듬히 세워 둔다", "태양을 따라 움직이게 한다"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "발전판의 방향 바꾸기"),
      h("p", {}, "계절을 봄에 두고 세 가지 방법의 하루 발전량을 기록해요. 태양을 똑바로 바라본 1시간의 발전량을 1시간분으로 세요."),
      done() < 3
        ? button("지금 방법 기록하기", () => {
            if (state.orbitDeg !== 0) return n.say("계절을 봄으로 맞춘 다음 기록해요.", true);
            note.record[state.mode] = dailyPower(0, state);
            if (state.mode === "fixed") note.tilt = state.tilt;
            note.save();
            n.say(`${MODES.find(([v]) => v === state.mode)[1]}의 하루 발전량을 적었어요.`);
          })
        : button("기록 비교하기", () => n.go(2)),
      n.message(),
      recordTable(["방법", "하루 발전량"], MODES.map(([v, name]) => [name + (v === "fixed" && note.tilt !== undefined ? ` (${note.tilt}°)` : ""), note.record[v] !== undefined ? `${note.record[v].toFixed(1)}시간분` : ""])),
    ],
  },
  {
    name: "설계",
    build: (n) =>
      done() < 3
        ? [h("h2", {}, "나만의 발전판 설계하기"), h("p", {}, "먼저 세 가지 방법을 모두 기록해요."), button("실험으로 돌아가기", () => n.go(1))]
        : [
            h("h2", {}, "봄날 하루의 발전량"),
            barChart({ title: "방법별 하루 발전량", max: 13, items: MODES.map(([v, name], i) => ({ name, value: note.record[v], text: `${note.record[v].toFixed(1)}`, color: ["#51628a", "#2f72b8", "#c9551b"][i] })) }),
            h("p", {}, "태양을 똑바로 바라볼수록 같은 넓이가 받는 빛이 많아 전기를 많이 만들어요. 움직이는 장치가 없다면 계절에 맞는 각도를 찾아야 해요."),
            h("h3", {}, "계절마다 알맞은 각도 찾기"),
            h("p", {}, "여름과 겨울에 「남쪽 보기」로 각도를 바꿔 보며 하루 발전량이 가장 많은 각도를 찾아 적어요."),
            button("지금 각도 적기", () => {
              const s = TRIES.find((t) => t.orbit === state.orbitDeg);
              if (!s || state.mode !== "fixed") return n.say("계절을 여름이나 겨울로, 발전판을 남쪽 보기로 맞춰요.", true);
              const value = dailyPower(s.orbit, state);
              const old = note.best[s.id];
              if (old && old.value >= value) return n.say(`${s.name}에는 앞서 적은 ${old.tilt}°가 더 많이 만들어요.`, true);
              note.best[s.id] = { tilt: state.tilt, value };
              note.save();
              n.say(`${s.name}의 각도를 적었어요. 더 많이 만드는 각도가 있는지 찾아봐요.`);
            }),
            n.message(),
            recordTable(["계절", "찾은 각도", "하루 발전량"], TRIES.map((s) => [s.name, note.best[s.id] && `${note.best[s.id].tilt}°`, note.best[s.id] && `${note.best[s.id].value.toFixed(1)}시간분`])),
            TRIES.every((s) => note.best[s.id]) && h("p", {}, "태양이 낮게 뜨는 겨울에는 판을 많이 세우고, 높이 뜨는 여름에는 눕히는 편이 좋아요."),
            button("단원 정리하기", () => n.go(3)),
          ],
  },
  {
    name: "단원 정리",
    build: (n) => {
      const answered = QUIZ.filter((_, i) => note.quiz[i] !== undefined).length;
      const wrong = QUIZ.filter((q, i) => note.quiz[i] !== undefined && note.quiz[i] !== q.answer);
      const again = [...new Set(wrong.map((q) => q.see))].map((id) => LESSONS.find((l) => l.id === id));
      return [
        h("h2", {}, "계절의 변화 돌아보기"),
        quizList(note, QUIZ, n),
        answered === QUIZ.length && h("p", { class: `message ${wrong.length ? "bad" : "good"}`, role: "status" }, wrong.length ? `${QUIZ.length}문제 가운데 ${QUIZ.length - wrong.length}문제를 맞혔어요. 아래 차시를 다시 살펴봐요.` : "모두 맞혔어요. 계절이 바뀌는 까닭을 친구에게 설명해 봐요."),
        answered === QUIZ.length && h("ul", { class: "again" }, again.map((l) => h("li", {}, h("a", { href: lessonUrl(l.id) }, `${l.span} ${l.title}`)))),
        h("p", { class: "next" }, h("a", { href: "../index.html" }, "첫 화면으로 돌아가기")),
      ];
    },
  },
]);

run({
  views: [view],
  update,
  tick: (dt) => {
    if (!playing) return;
    state.hour += dt * 1.8;
    if (state.hour > 20) state.hour = 4; // 멈추기를 누를 때까지 되풀이한다
    update();
  },
});
