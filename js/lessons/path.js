/** 5~6차시. 계절별로 태양이 지나가는 길, 남중 고도, 낮의 길이를 비교한다. */
import { DomeView } from "../core/dome-view.js";
import { EavesView } from "../core/eaves-view.js";
import { sunIntoRoom } from "../core/house.js";
import { noonAltitude, dayLength, formatHour, formatDuration, TILT } from "../core/astro.js";
import { lineChart } from "../core/charts.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, rangeField, run, seasonAt, seasonField, SEASONS, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const state = { orbitDeg: 90, hour: 12, tiltDeg: TILT, showAll: true };
const note = openNote("path", {});
let playing = false;

const season = seasonField({ value: "summer", onPick: (id) => { state.orbitDeg = SEASONS.find((s) => s.id === id).orbit; update(); } });
const all = choiceField({ name: "태양의 길", options: [["all", "모두 보기"], ["one", "이 계절만"]], value: "all", attr: "paths", onPick: (v) => { state.showAll = v === "all"; update(); } });
const hour = rangeField({
  id: "hour", name: "시각", min: 4, max: 20, step: 0.25, value: 12, wide: true, format: formatHour,
  onInput: (v) => {
    setPlaying(false);
    state.hour = v;
    update();
  },
  action: { id: "play", text: "하루 보내기", onclick: () => setPlaying(!playing) },
});

const domeCanvas = canvas();
const eavesCanvas = canvas();
const labels = labelLayer();
const eavesLabels = labelLayer();
const eavesNote = h("p", { class: "eaves-note" });
const lab = buildLab({
  id: "path",
  main: { name: "태양의 길", label: "네 계절의 태양이 지나가는 길", content: domeCanvas, overlay: [labels, viewTools(() => dome), h("p", { class: "note-scale" }, "흰 구슬은 한 시간마다의 태양 자리예요. 끌어서 돌려 볼 수 있어요.")] },
  side: { name: "한옥 처마", label: "한옥을 잘라 본 모습과 정오의 햇빛", content: eavesCanvas, overlay: [eavesLabels, eavesNote] },
  readings: [["남중 고도", "alt"], ["낮의 길이", "day"], ["해 뜨고 지는 때", "rise"]],
  controls: [season.el, all.el, hour.el],
});
const [dome, eaves] = openScenes((q) => [new DomeView(domeCanvas, q, labels, SEASONS), new EavesView(eavesCanvas, q, eavesLabels)]);

function setPlaying(on) {
  playing = on;
  hour.action.textContent = on ? "멈추기" : "하루 보내기";
}

function update() {
  dome.setState(state);
  eaves.setState({ orbitDeg: state.orbitDeg });
  const day = dayLength(state.orbitDeg);
  lab.read("alt", `${noonAltitude(state.orbitDeg).toFixed(1)}°`);
  lab.read("day", formatDuration(day));
  lab.read("rise", `${formatHour(12 - day / 2)}~${formatHour(12 + day / 2)}`);
  season.set(seasonAt(state.orbitDeg).id);
  all.set(state.showAll ? "all" : "one");
  hour.set(state.hour);
  const inside = sunIntoRoom(noonAltitude(state.orbitDeg));
  eavesNote.textContent = inside > 0 ? `정오의 햇빛이 방 안으로 ${inside.toFixed(1)}m 들어와요` : "처마가 정오의 햇빛을 막아 방 안이 그늘져요";
}

const done = () => SEASONS.filter((s) => note.record[s.id]).length;
const table = () =>
  recordTable(
    ["계절", "남중 고도", "낮의 길이", "방에 든 햇빛"],
    SEASONS.map((s) => {
      const r = note.record[s.id];
      return [s.name, r && `${r.alt.toFixed(1)}°`, r && formatDuration(r.day), r && `${r.room.toFixed(1)}m`];
    }),
  );
const plot = (title, k, y) => [
  h("p", { class: "chart-name" }, title),
  lineChart({ title, height: 140, x: { labels: SEASONS.map((s) => s.name) }, y, legend: false, series: [{ name: title, color: "#14264f", points: SEASONS.map((s, i) => [i, note.record[s.id][k]]) }] }),
];

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "여름에 태양이 지나가는 길은?",
    text: "둥근 지붕은 우리가 보는 하늘이에요. 여름과 겨울에 태양이 지나가는 길을 비교하기 전에, 여름의 길은 겨울과 어떻게 다를지 예상해 봐요.",
    options: ["더 높고 더 길다", "더 높지만 길이는 같다", "높이는 같고 더 길다"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "계절마다 태양의 길 재기"),
      h("p", {}, "계절을 바꾸며 남중 고도와 낮의 길이를 기록해요. 오른쪽 한옥에서 햇빛이 방 안까지 들어오는지도 살펴봐요."),
      done() < 4
        ? button("지금 계절 기록하기", () => {
            const s = seasonAt(state.orbitDeg);
            note.record[s.id] = { alt: noonAltitude(s.orbit), day: dayLength(s.orbit), room: sunIntoRoom(noonAltitude(s.orbit)) };
            note.save();
            n.say(`${s.name}의 값을 적었어요.`);
          })
        : button("기록 비교하기", () => n.go(2)),
      n.message(),
      table(),
    ],
  },
  {
    name: "기록",
    build: (n) =>
      done() < 4
        ? [h("h2", {}, "기록 비교하기"), h("p", {}, `${4 - done()}개 계절을 더 기록하면 그래프를 볼 수 있어요.`), button("실험으로 돌아가기", () => n.go(1))]
        : [
            h("h2", {}, "남중 고도와 낮의 길이"),
            plot("남중 고도", "alt", { min: 0, max: 90, ticks: [0, 30, 60, 90], unit: "°" }),
            plot("낮의 길이", "day", { min: 8, max: 16, ticks: [8, 12, 16], unit: "시간" }),
            h("p", {}, "두 그래프의 모양이 닮았어요. 남중 고도가 높은 여름에는 태양이 지나가는 길이 길어 낮도 길고, 겨울에는 길이 짧아 낮도 짧아요."),
            h("p", {}, "옛사람들은 이 차이를 알고 처마를 길게 내어 여름 햇빛은 막고 겨울 햇빛은 방 안까지 들였어요."),
            button("정리하기", () => n.go(3)),
          ],
  },
  wrapPage(note, {
    id: "path",
    title: "계절별 남중 고도와 낮의 길이",
    parts: [
      "태양의 남중 고도는 ",
      { options: ["여름", "겨울"], answer: "여름" },
      "에 가장 높고 ",
      { options: ["여름", "겨울"], answer: "겨울" },
      "에 가장 낮아요. 남중 고도가 높을수록 낮의 길이는 ",
      { options: ["길어요", "짧아요"], answer: "길어요" },
      ". 봄과 가을의 남중 고도는 서로 ",
      { options: ["비슷해요", "크게 달라요"], answer: "비슷해요" },
      ".",
    ],
    quiz: [
      { text: "태양은 일 년 내내 정확히 동쪽에서 떠서 서쪽으로 져요.", answer: false, why: "둥근 지붕에서 보면 여름에는 북쪽으로 치우쳐, 겨울에는 남쪽으로 치우쳐 뜨고 져요. 정동쪽에서 뜨는 때는 춘분과 추분 무렵이에요." },
      { text: "한옥의 처마는 겨울보다 여름의 햇빛을 더 많이 막아요.", answer: true, why: "여름에는 태양이 높아 처마 그늘이 방 앞에 드리우고, 겨울에는 태양이 낮아 햇빛이 처마 밑으로 들어와요." },
    ],
  }),
]);

run({
  views: [dome, eaves],
  update,
  tick: (dt) => {
    if (!playing) return;
    state.hour += dt * 1.8;
    if (state.hour > 20) state.hour = 4; // 멈추기를 누를 때까지 되풀이한다
    update();
  },
});
