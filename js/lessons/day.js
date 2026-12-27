/** 3~4차시. 하루 동안 태양 고도, 그림자 길이, 기온을 재고 그래프로 비교한다. */
import { GroundView } from "../core/ground-view.js";
import { altitude, shadowLength, formatHour, TILT } from "../core/astro.js";
import { airTemperature } from "../core/energy.js";
import { lineChart } from "../core/charts.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, planMarks, rangeField, run, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const TIMES = [9, 10, 11, 12, 13, 14, 15, 16];
const COLORS = { alt: "#c9551b", shadow: "#2f72b8", temp: "#1f8a4c" };
const state = { orbitDeg: 0, hour: 9, tiltDeg: TILT };
const note = openNote("day", {});
let playing = false;

const at = (hour) => ({ alt: altitude(0, hour), shadow: shadowLength(10, altitude(0, hour)), temp: airTemperature(hour) });

const hourField = rangeField({
  id: "hour", name: "시각", min: 6, max: 18, step: 0.25, value: 9, wide: true, format: formatHour,
  onInput: (v) => {
    setPlaying(false);
    state.hour = v;
    update();
  },
  action: { id: "play", text: "하루 보내기", onclick: () => setPlaying(!playing) },
});
const jump = choiceField({ name: "재는 시각", options: TIMES.map((t) => [t, `${t}시`]), value: 9, attr: "time", wide: true, onPick: (t) => { setPlaying(false); state.hour = t; update(); } });

const el = canvas();
const labels = labelLayer();
const gauge = h("div", { class: "thermo" }, h("span", { class: "thermo-name" }, "기온"), h("div", { class: "thermo-tube" }, h("i")), h("strong"));
const chart = h("div", { class: "side-chart stack" });
const lab = buildLab({
  id: "day",
  main: {
    name: "측정하기", label: "하루 동안 움직이는 태양과 막대 그림자", content: el,
    split: true,
    overlay: [labels, planMarks(), viewTools(() => view), gauge],
  },
  side: { name: "그래프", label: "시각에 따라 달라지는 값과 기록한 값의 그래프", content: chart },
  readings: [["태양 고도", "alt"], ["그림자 길이", "shadow"], ["기온", "temp"]],
  controls: [hourField.el, jump.el],
});
const view = openScenes((q) => new GroundView(el, q, labels, { top: 58, orbit: true }));

function setPlaying(on) {
  playing = on;
  hourField.action.textContent = on ? "멈추기" : "하루 보내기";
}

function update() {
  view.setState(state);
  const now = at(state.hour);
  lab.read("alt", `${Math.max(0, now.alt).toFixed(1)}°`);
  lab.read("shadow", now.shadow === null || now.shadow > 99 ? "1m 넘음" : `${now.shadow.toFixed(1)}cm`);
  lab.read("temp", `${now.temp.toFixed(1)}℃`);
  hourField.set(state.hour);
  jump.set(state.hour);
  chart.replaceChildren(...plots());
  gauge.querySelector("i").style.height = `${((now.temp - 5) / 18) * 100}%`;
  gauge.querySelector("strong").textContent = `${now.temp.toFixed(1)}℃`;
}

const taken = () => TIMES.filter((t) => note.record[t]);
const [DAWN, DUSK] = [6, 18];
/** 옅은 선은 해가 뜬 뒤 지금 시각까지 달라진 값, 굵은 선과 점은 학생이 기록한 값이다. */
function plot(k, title, y, last) {
  const fits = (v) => v !== null && v >= y.min && v <= y.max;
  const passed = [];
  for (let t = DAWN; t < state.hour; t += 0.25) passed.push([t, at(t)[k]]);
  const now = at(state.hour)[k];
  passed.push([state.hour, now]);
  return lineChart({
    title, height: last ? 100 : 82, hideX: !last, caption: { color: COLORS[k] }, y, legend: false,
    x: { min: DAWN, max: DUSK, ticks: [6, 8, 10, 12, 14, 16, 18].map((t) => [t, `${t}시`]) },
    series: [
      { name: title, color: COLORS[k], points: passed.filter(([, v]) => fits(v)), dots: false, faint: true },
      { name: title, color: COLORS[k], points: taken().map((t) => [t, note.record[t][k]]) },
    ],
    cursor: { x: state.hour, y: fits(now) ? now : undefined },
  });
}
const plots = () => [
  plot("alt", "태양 고도", { min: 0, max: 60, ticks: [0, 30, 60], unit: "°" }),
  plot("shadow", "그림자 길이", { min: 0, max: 30, ticks: [0, 15, 30], unit: "cm" }),
  plot("temp", "기온", { min: 0, max: 20, ticks: [0, 10, 20], unit: "℃" }, true),
];

function record(n) {
  if (!TIMES.includes(state.hour)) return n.say("재는 시각 단추로 정각에 맞춘 다음 기록해요.", true);
  note.record[state.hour] = at(state.hour);
  note.save();
  n.flash = { text: `${state.hour}시의 값을 적었어요.` };
  const next = TIMES.find((t) => !note.record[t]);
  if (next) state.hour = next;
  update();
  n.refresh();
}

const table = () =>
  recordTable(
    ["시각", "태양 고도", "그림자", "기온"],
    TIMES.map((t) => {
      const r = note.record[t];
      return [`${t}시`, r && `${r.alt.toFixed(1)}°`, r && `${r.shadow.toFixed(1)}cm`, r && `${r.temp.toFixed(1)}℃`];
    }),
  );

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "하루 중 언제 가장 따뜻할까요?",
    text: "맑은 봄날, 막대 하나를 세워 두고 하루 동안 태양 고도와 그림자 길이, 기온을 재려고 해요. 기온이 가장 높은 때는 언제일지 예상해 봐요.",
    options: ["태양이 가장 높이 뜬 때", "태양이 가장 높이 뜬 때보다 조금 뒤", "해가 질 무렵"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "한 시간마다 재기"),
      h("p", {}, "시각을 옮기며 세 가지 값을 기록해요. 기록하면 다음 시각으로 넘어가요."),
      taken().length < TIMES.length ? button("지금 값 기록하기", () => record(n)) : button("그래프로 비교하기", () => n.go(2)),
      n.message(),
      table(),
      h("p", { class: "small" }, "이 실험에서는 태양이 가장 높이 뜨는 때를 낮 12시로 맞추었어요. 실제 우리나라에서는 12시 30분 무렵이에요. 기온은 맑은 봄날을 가정해 계산한 값이에요."),
    ],
  },
  {
    name: "기록",
    build: (n) => {
      if (taken().length < TIMES.length) return [h("h2", {}, "그래프로 비교하기"), h("p", {}, `${TIMES.length - taken().length}번을 더 기록하면 비교할 수 있어요.`), button("실험으로 돌아가기", () => n.go(1))];
      const top = (k, best) => TIMES.reduce((a, b) => (best(note.record[b][k], note.record[a][k]) ? b : a));
      const high = (a, b) => a > b;
      const low = (a, b) => a < b;
      return [
        h("h2", {}, "세 값은 어떻게 달라졌나요?"),
        recordTable(["", "시각"], [["태양 고도가 가장 높은 때", `${top("alt", high)}시`], ["그림자가 가장 짧은 때", `${top("shadow", low)}시`], ["기온이 가장 높은 때", `${top("temp", high)}시`]]),
        h("p", {}, note.guess === 1 ? "예상한 대로 기온은 태양이 가장 높이 뜬 때보다 조금 뒤에 가장 높았어요." : "예상과 달리 기온은 태양이 가장 높이 뜬 때보다 조금 뒤에 가장 높았어요."),
        h("p", {}, "햇빛이 땅을 데우고, 데워진 땅이 다시 공기를 데우는 데 시간이 걸리기 때문이에요. 그래프에서 모양이 비슷한 것과 반대인 것을 찾아봐요."),
        button("정리하기", () => n.go(3)),
      ];
    },
  },
  wrapPage(note, {
    id: "day",
    title: "태양 고도, 그림자, 기온의 관계",
    parts: [
      "하루 동안 태양 고도가 높아지면 그림자 길이는 ",
      { options: ["짧아지고", "길어지고"], answer: "짧아지고" },
      " 기온은 대체로 ",
      { options: ["높아져요", "낮아져요"], answer: "높아져요" },
      ". 기온이 가장 높은 때는 태양 고도가 가장 높은 때보다 ",
      { options: ["빨라요", "늦어요"], answer: "늦어요" },
      ".",
    ],
    quiz: [
      { text: "태양이 정남쪽에 왔을 때 하루 중 태양 고도가 가장 높아요.", answer: true, why: "이때를 태양이 남중했다고 하고, 이때의 고도를 남중 고도라고 해요." },
      { text: "그림자 길이 그래프와 태양 고도 그래프는 모양이 비슷해요.", answer: false, why: "태양 고도가 높아질 때 그림자는 짧아지므로 오르내리는 모양이 서로 반대예요." },
    ],
  }),
]);

run({
  views: [view],
  update,
  tick: (dt) => {
    if (!playing) return;
    state.hour += dt * 1.1;
    if (state.hour > 18) state.hour = 6; // 멈추기를 누를 때까지 되풀이한다
    update();
  },
});
