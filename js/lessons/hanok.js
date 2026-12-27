/** 예비 차시. 한옥의 처마 길이와 집의 방향을 바꾸며 방에 드는 햇빛과 비를 비교한다. */
import { HouseView } from "../core/house-view.js";
import { EavesView } from "../core/eaves-view.js";
import { facesSun, HANOK, rainIntoRoom, roomSun, sunnyHours } from "../core/house.js";
import { altitude, formatDuration, formatHour } from "../core/astro.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, rangeField, run, seasonAt, seasonField, SEASONS, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const SUMMER = 90;
const WINTER = 270;
const EAVES = [0, 1.25, 2.5];
const TASKS = EAVES.flatMap((overhang) => [SUMMER, WINTER].map((orbitDeg) => ({ overhang, orbitDeg })));
const FACINGS = [[0, "남쪽"], [-90, "동쪽"], [90, "서쪽"], [180, "북쪽"]];
const state = { orbitDeg: SUMMER, hour: 12, overhang: HANOK.overhang, facing: 0, rain: false };
const note = openNote("hanok", { ways: {} });
let playing = false;

const stop = (change) => {
  setPlaying(false);
  set(change);
};
const season = seasonField({ value: "summer", onPick: (id) => set({ orbitDeg: SEASONS.find((s) => s.id === id).orbit }) });
const weather = choiceField({ name: "날씨", options: [["sun", "맑음"], ["rain", "비"]], value: "sun", attr: "weather", onPick: (v) => set({ rain: v === "rain" }) });
const hour = rangeField({ id: "hour", name: "시각", min: 5, max: 19, step: 0.25, value: 12, wide: true, format: formatHour, onInput: (v) => stop({ hour: v }), action: { id: "play", text: "하루 보내기", onclick: () => setPlaying(!playing) } });
const eave = rangeField({ id: "eave", name: "처마 길이", min: 0, max: 2.5, step: 0.25, value: state.overhang, format: (v) => `${Number(v).toFixed(2)}m`, onInput: (v) => set({ overhang: v }) });
const facing = choiceField({ name: "집의 방향", options: FACINGS, value: 0, attr: "facing", onPick: (v) => set({ facing: v }) });

const el = canvas();
const cutCanvas = canvas();
const labels = labelLayer();
const cutLabels = labelLayer();
const cutNote = h("p", { class: "eaves-note" });
const lab = buildLab({
  id: "hanok",
  main: { name: "한옥 보기", label: "햇빛과 비를 맞는 한옥", content: el, overlay: [labels, viewTools(() => house, [["yard", "마당에서"], ["room", "마루에서"]]), h("p", { class: "note-scale dark" }, "「마루에서」를 누르면 마루 끝에 앉아 처마와 태양을 볼 수 있어요.")] },
  side: { name: "잘라 보기", label: "한옥을 잘라 본 모습. 왼쪽이 집의 앞쪽이다", content: cutCanvas, overlay: [cutLabels, cutNote] },
  readings: [["태양 고도", "alt"], ["방에 든 햇빛", "reach"], ["하루 동안 드는 시간", "hours"]],
  controls: [season.el, weather.el, hour.el, eave.el, facing.el],
});
const [house, cut] = openScenes((q) => [new HouseView(el, q, labels), new EavesView(cutCanvas, q, cutLabels, { turn: 34 })]);

function set(change) {
  Object.assign(state, change);
  update();
}

function setPlaying(on) {
  playing = on;
  hour.action.textContent = on ? "멈추기" : "하루 보내기";
}

function describe(reach) {
  if (state.rain) {
    const wet = rainIntoRoom(state.overhang);
    return wet > 0 ? `비가 방 안으로 ${wet.toFixed(1)}m 들이쳐요` : "처마가 비를 막아 벽과 방이 젖지 않아요";
  }
  if (altitude(state.orbitDeg, state.hour) <= 0) return "해가 떠 있지 않은 때예요";
  if (!facesSun(state.orbitDeg, state.hour, state.facing)) return "태양이 집 뒤쪽에 있어 방에 햇빛이 들지 않아요";
  return reach > 0 ? `햇빛이 방 안으로 ${reach.toFixed(1)}m 들어와요` : "햇빛이 방 안에 들지 않아요";
}

function update() {
  house.setState(state);
  cut.setState(state);
  const reach = roomSun(state.orbitDeg, state.hour, state);
  lab.read("alt", `${Math.max(0, altitude(state.orbitDeg, state.hour)).toFixed(1)}°`);
  lab.read("reach", state.rain ? "비 옴" : `${reach.toFixed(1)}m`);
  const hours = sunnyHours(state.orbitDeg, state);
  lab.read("hours", state.rain ? "비 옴" : hours ? formatDuration(hours) : "들지 않음");
  cutNote.textContent = describe(reach);
  season.set(seasonAt(state.orbitDeg).id);
  weather.set(state.rain ? "rain" : "sun");
  hour.set(state.hour);
  eave.set(state.overhang);
  facing.set(state.facing);
}

const key = (t) => `${t.overhang}:${t.orbitDeg}`;
const left = () => TASKS.filter((t) => !(key(t) in note.record));
const seasonName = (o) => (o === SUMMER ? "여름" : "겨울");
const eaveName = (v) => (v === 0 ? "없음" : `${v}m`);

function record(n) {
  const task = TASKS.find((t) => key(t) === key(state));
  if (!task || state.hour !== 12 || state.facing !== 0 || state.rain) return n.say("맑은 날 낮 12시, 남쪽을 보는 집에서 처마가 0m, 1.25m, 2.5m일 때 여름과 겨울을 재요.", true);
  note.record[key(task)] = roomSun(state.orbitDeg, 12, state);
  note.save();
  n.flash = { text: `처마 ${eaveName(task.overhang)}, ${seasonName(task.orbitDeg)}의 값을 적었어요.` };
  const next = left()[0];
  if (next) set(next);
  n.refresh();
}

const table = () =>
  recordTable(
    ["처마 길이", "여름 한낮", "겨울 한낮"],
    EAVES.map((v) => [eaveName(v), ...[SUMMER, WINTER].map((o) => {
      const r = note.record[`${v}:${o}`];
      return r !== undefined && `${r.toFixed(1)}m`;
    })]),
  );

function recordWay(n) {
  note.ways[state.facing] = [SUMMER, WINTER].map((o) => sunnyHours(o, { facing: state.facing }));
  note.save();
  n.refresh();
}
const waysLeft = () => FACINGS.filter(([f]) => !note.ways[f]);
const waysTable = () =>
  recordTable(
    ["집의 방향", "여름", "겨울"],
    FACINGS.map(([f, name]) => [name, ...[0, 1].map((i) => note.ways[f] && (note.ways[f][i] ? formatDuration(note.ways[f][i]) : "들지 않음"))]),
  );

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "처마를 없애면 여름 방은 어떻게 될까요?",
    text: "한옥의 처마는 지붕이 벽보다 밖으로 길게 나온 부분이에요. 남쪽을 보는 한옥에서 처마를 없애면 여름 한낮에 방으로 들어오는 햇빛은 어떻게 될지 예상해 봐요.",
    options: ["더 많이 들어온다", "그대로이다", "더 적게 들어온다"],
  }),
  {
    name: "처마",
    build: (n) => [
      h("h2", {}, "처마 길이를 바꾸어 재기"),
      h("p", {}, "처마 길이와 계절을 바꾸며 낮 12시에 햇빛이 방 안으로 들어온 길이를 기록해요. 기록하면 다음 조건으로 넘어가요."),
      left().length > 0 ? button("지금 값 기록하기", () => record(n)) : button("집의 방향 알아보기", () => { set({ overhang: HANOK.overhang, orbitDeg: WINTER, hour: 12, facing: 0, rain: false }); n.go(2); }),
      n.message(),
      table(),
      left().length === 0 && [
        h("p", {}, note.guess === 0 ? "예상한 대로 처마가 없으면 여름 한낮의 햇빛이 방 안까지 들어와요." : "예상과 달리 처마가 없으면 여름 한낮의 햇빛이 방 안까지 들어와요."),
        h("p", {}, "그렇다고 처마를 아주 길게 만들면 겨울에 들어오는 햇빛이 줄어요. 알맞은 길이의 처마는 태양이 높은 여름에는 햇빛을 막고, 태양이 낮은 겨울에는 햇빛을 방 깊숙이 들여요."),
        h("p", {}, "날씨를 「비」로 바꾸고 처마 길이를 옮겨 봐요. 처마는 비가 벽과 마루에 들이치는 것도 막아요."),
      ],
    ],
  },
  {
    name: "방향",
    build: (n) => [
      h("h2", {}, "집은 어느 쪽을 보는 것이 좋을까요?"),
      h("p", {}, "집의 방향을 바꾸고 「하루 보내기」로 살펴본 다음, 하루 동안 방에 햇빛이 드는 시간을 기록해요. 처마 길이는 1.25m예요."),
      waysLeft().length > 0 ? button(`${FACINGS.find(([f]) => f === state.facing)[1]} 기록하기`, () => recordWay(n), { id: "way" }) : button("정리하기", () => n.go(3)),
      waysTable(),
      waysLeft().length === 0 && h("p", {}, "남쪽을 보는 집은 겨울에 햇빛이 가장 오래 들고 여름에는 들지 않아요. 우리 조상들이 남쪽을 보는 집을 좋아한 까닭 가운데 하나예요."),
    ],
  },
  wrapPage(note, {
    id: "hanok",
    title: "한옥에 담긴 과학",
    parts: [
      "여름에는 태양의 남중 고도가 ",
      { options: ["높아", "낮아"], answer: "높아" },
      " 처마가 햇빛을 ",
      { options: ["막아요", "들여요"], answer: "막아요" },
      ". 겨울에는 남중 고도가 낮아 햇빛이 처마 ",
      { options: ["아래로", "위로"], answer: "아래로" },
      " 들어와 방을 비춰요. 그래서 한옥은 ",
      { options: ["남쪽", "북쪽"], answer: "남쪽" },
      "을 보게 지으면 여름에 시원하고 겨울에 따뜻해요.",
    ],
    quiz: [
      { text: "처마는 길면 길수록 좋아요.", answer: false, why: "처마가 너무 길면 겨울에 방으로 들어오는 햇빛까지 막아요." },
      { text: "한옥의 처마는 태양 고도가 계절마다 달라지는 것을 이용한 구조예요.", answer: true, why: "높이 뜨는 여름 태양은 가리고 낮게 뜨는 겨울 태양은 들여요. 바람이 지나는 대청마루와 바닥을 데우는 온돌에도 여름과 겨울을 나는 지혜가 담겨 있어요." },
    ],
  }),
]);
// 방향 쪽의 단추 이름에 지금 방향이 들어가므로 방향을 바꾸면 다시 그린다
facing.el.addEventListener("click", () => notebook.index === 2 && notebook.refresh());

run({
  views: [house, cut],
  update,
  tick: (dt) => {
    if (!playing) return;
    state.hour += dt * 1.1;
    if (state.hour > 19) state.hour = 5; // 멈추기를 누를 때까지 되풀이한다
    update();
  },
});
