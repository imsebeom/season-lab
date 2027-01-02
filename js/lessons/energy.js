/** 7차시. 빛의 각도를 바꾸며 같은 넓이가 받는 빛의 양을 비교한다. */
import { BeamView, BEAM } from "../core/beam-view.js";
import { noonAltitude } from "../core/astro.js";
import { lightShare, litArea } from "../core/energy.js";
import { barChart } from "../core/charts.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, rangeField, run, viewTools, SEASONS } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

const CELL = 0.25; // 모눈 한 칸의 넓이
const SET = SEASONS.filter((s) => s.id !== "autumn").map((s) => ({ ...s, name: s.id === "spring" ? "봄, 가을" : s.name, alt: noonAltitude(s.orbit) }));
const state = { alt: SET[1].alt, world: "torch" };
const note = openNote("energy", {});

const cells = (alt) => Math.round(litArea(BEAM, alt) / CELL);
const at = () => SET.find((s) => Math.abs(s.alt - state.alt) < 0.3);

const preset = choiceField({ name: "남중 고도", options: SET.map((s) => [s.id, `${s.name} ${s.alt.toFixed(1)}°`]), value: "summer", attr: "place", wide: true, onPick: (id) => { state.alt = SET.find((s) => s.id === id).alt; update(); } });
const slider = rangeField({ id: "alt", name: "빛의 각도", min: 20, max: 90, step: 0.5, value: state.alt, wide: true, format: (v) => `${Number(v).toFixed(1)}°`, onInput: (v) => { state.alt = v; update(); } });

const WORLD_NOTE = {
  torch: "손전등에서 나오는 빛의 양과 판까지의 거리는 늘 같아요.",
  sun: "햇빛은 태양을 향한 지구의 반쪽을 감싸요. 빛이 닿은 칸은 손전등으로 비출 때의 값이에요. 실제 태양은 훨씬 크고 멀리 있어요.",
};
/** 지구에서는 우리나라의 남중 고도가 겨울과 여름 사이에서만 달라진다. */
function pickWorld(v) {
  state.world = v;
  const [low, high] = v === "sun" ? [29.5, 76.5] : [20, 90];
  Object.assign(slider.el.querySelector("input"), { min: low, max: high });
  state.alt = Math.min(high, Math.max(low, state.alt));
  view.setWorld(v === "sun");
  update();
}
const world = choiceField({ name: "보는 방식", options: [["torch", "손전등과 모눈판"], ["sun", "태양과 지구"]], value: "torch", attr: "world", wide: true, onPick: pickWorld });
const worldNote = h("p", { class: "note-scale dark" });

const el = canvas();
const labels = labelLayer();
const cell = h("div", { class: "side-chart cell-box" });
const lab = buildLab({
  id: "energy",
  main: { name: "빛 비추기", label: "빛줄기가 모눈에 닿은 모습", content: el, overlay: [labels, viewTools(() => view), worldNote] },
  side: { name: "한 칸의 밝기", label: "모눈 한 칸이 받는 빛의 양", content: cell },
  readings: [["빛이 닿은 칸", "cells"], ["한 칸이 받는 빛", "share"], ["각도", "alt"]],
  controls: [world.el, preset.el, slider.el],
});
const view = openScenes((q) => new BeamView(el, q, labels));

/** 똑바로 비출 때와 지금, 모눈 한 칸의 밝기를 나란히 보여 준다. 같은 한 칸이므로 크기는 늘 같게 그린다. */
const CELL_LIGHT = { torch: [[19, 26, 48], [255, 214, 120]], sun: [[45, 58, 30], [226, 232, 122]] };
function cellColor(share) {
  const [dark, bright] = CELL_LIGHT[state.world];
  return `rgb(${dark.map((d, i) => Math.round(d + (bright[i] - d) * share)).join(" ")})`;
}
function drawCell() {
  const share = lightShare(state.alt);
  const box = (name, value) => h("figure", {}, h("div", { class: "cell", style: `background: ${cellColor(value)}` }), h("figcaption", {}, name, h("strong", {}, `${Math.round(value * 100)}%`)));
  cell.replaceChildren(h("p", { class: "chart-name" }, "모눈 한 칸의 밝기"), h("div", { class: "cells" }, box("똑바로 비출 때", 1), box("지금", share)));
}

function update() {
  view.setState(state);
  drawCell();
  world.set(state.world);
  worldNote.textContent = WORLD_NOTE[state.world];
  lab.read("cells", `약 ${cells(state.alt)}칸`);
  lab.read("share", `${Math.round(lightShare(state.alt) * 100)}%`);
  lab.read("alt", `${state.alt.toFixed(1)}°`);
  slider.set(state.alt);
  preset.set(at()?.id);
}

const done = () => SET.filter((s) => note.record[s.id]).length;
const table = () =>
  recordTable(
    ["계절", "각도", "빛이 닿은 칸", "한 칸이 받는 빛"],
    SET.map((s) => {
      const r = note.record[s.id];
      return [s.name, `${s.alt.toFixed(1)}°`, r && `약 ${r.cells}칸`, r && `${r.share}%`];
    }),
  );

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "비스듬히 비추면 어떻게 될까요?",
    text: "손전등을 태양, 모눈판을 땅이라고 생각해요. 손전등을 눕혀 비스듬히 비추면 모눈 한 칸이 받는 빛은 어떻게 될지 예상해 봐요.",
    options: ["많아진다", "그대로이다", "적어진다"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "각도를 바꾸며 비추기"),
      h("p", {}, "계절의 남중 고도에 맞춰 손전등을 기울이고 빛이 닿은 칸 수와 한 칸이 받는 빛을 기록해요. 각도 말고 다른 것은 모두 같아요. 보는 방식을 「태양과 지구」로 바꾸면 같은 일을 지구에서 볼 수 있어요."),
      done() < 3
        ? button("지금 값 기록하기", () => {
            const s = at();
            if (!s) return n.say("남중 고도 단추로 계절 하나에 맞춘 다음 기록해요.", true);
            note.record[s.id] = { cells: cells(s.alt), share: Math.round(lightShare(s.alt) * 100) };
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
      done() < 3
        ? [h("h2", {}, "기록 비교하기"), h("p", {}, `${3 - done()}번을 더 기록하면 비교할 수 있어요.`), button("실험으로 돌아가기", () => n.go(1))]
        : [
            h("h2", {}, "한 칸이 받는 빛 비교하기"),
            barChart({ title: "한 칸이 받는 빛", max: 100, items: SET.map((s) => ({ name: s.name, value: note.record[s.id].share, text: `${note.record[s.id].share}%`, color: s.color })) }),
            h("p", {}, note.guess === 2 ? "예상한 대로 비스듬히 비출수록 한 칸이 받는 빛이 적어져요." : "예상과 달리 비스듬히 비출수록 한 칸이 받는 빛이 적어져요."),
            h("p", {}, "나오는 빛의 양은 같은데 더 넓은 곳에 퍼지기 때문이에요. 겨울에는 여름의 절반 정도만 받아요."),
            button("정리하기", () => n.go(3)),
          ],
  },
  wrapPage(note, {
    id: "energy",
    title: "계절에 따라 기온이 다른 까닭",
    parts: [
      "태양의 남중 고도가 높아지면 빛이 닿는 넓이가 ",
      { options: ["넓어져", "좁아져"], answer: "좁아져" },
      " 같은 넓이의 땅이 받는 태양 에너지가 ",
      { options: ["많아져요", "적어져요"], answer: "많아져요" },
      ". 그래서 남중 고도가 높고 낮이 긴 ",
      { options: ["여름", "겨울"], answer: "여름" },
      "에 기온이 높아요.",
    ],
    quiz: [
      { text: "겨울에는 태양이 내보내는 빛의 양이 줄어들어 추워요.", answer: false, why: "태양이 내보내는 빛은 거의 같아요. 비스듬히 비쳐 넓게 퍼지고 낮도 짧아 땅이 받는 양이 적어지는 거예요." },
      { text: "빛이 똑바로 비칠수록 같은 넓이가 받는 빛이 많아요.", answer: true, why: "빛줄기가 좁은 곳에 모이기 때문이에요. 각도를 90°로 맞추면 한 칸이 받는 빛이 가장 많아요." },
    ],
  }),
]);

run({ views: [view], update });
