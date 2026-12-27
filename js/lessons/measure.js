/** 2차시. 자, 각도기, 실을 차례로 놓아 태양 고도를 재고 막대 길이를 바꾸어 다시 잰다. */
import { MeasureView, drawProtractor, drawRuler } from "../core/measure-view.js";
import { altitude } from "../core/astro.js";
import { buildLab, canvas, choiceField, labelLayer, openScenes, rangeField, run, viewTools } from "../core/lab.js";
import { Notebook, openNote, guessPage, wrapPage, recordTable, button, h } from "../core/notebook.js";

// base는 자가 그림자와 나란해지는 슬라이더 값이다. 잴 때마다 달라야 직접 맞추게 된다
const TASKS = [
  { hour: 10, name: "오전 10시", stick: 1, base: 205 },
  { hour: 10, name: "오전 10시", stick: 1.5, base: 130 },
  { hour: 12, name: "낮 12시", stick: 1, base: 250 },
].map((t) => ({ ...t, alt: altitude(0, t.hour) })); // 봄의 어느 날
const STEPS = ["방향 맞추기", "각도기 놓기", "실 연결하기", "각도 읽기"];
const GUIDE = [
  "자를 돌려 그림자가 자의 눈금 위에 곧게 놓이게 해요.",
  "각도기의 중심(빨간 점)을 그림자의 끝에 맞춰요.",
  "막대 끝과 각도기의 중심을 실로 이어요.",
  "실이 지나는 각도기의 눈금을 읽어 적어요.",
];
const note = openNote("measure", {});
const key = (t) => `${t.hour}:${t.stick}`;
const state = {};
let guide = { text: GUIDE[0] };

const shadow = () => (10 * state.stick) / Math.tan((state.alt * Math.PI) / 180);
const off = () => ((state.turn - state.base + 540) % 360) - 180;

const steps = choiceField({ name: "순서", options: STEPS.map((t, i) => [i + 1, `${i + 1} ${t}`]), value: 1, attr: "step", wide: true, onPick: (v) => goTo(v) });
const say = h("p", { class: "guide", role: "status" });
const turnField = rangeField({ id: "turn", name: "자 돌리기", min: 0, max: 360, step: 0.5, value: 0, wide: true, format: () => "", onInput: (v) => set({ turn: v }), action: { id: "fix-turn", text: "위치 확정", onclick: checkTurn } });
const moveField = rangeField({ id: "move", name: "각도기 옮기기", min: 0, max: 25, step: 0.1, value: 0, wide: true, format: (v) => `${Number(v).toFixed(1)}cm`, onInput: (v) => set({ move: v }), action: { id: "fix-move", text: "여기에 놓기", onclick: checkMove } });
const linkField = h("div", { class: "field wide" }, h("span", { class: "field-name" }, "실"), h("div", {}, h("button", { type: "button", class: "primary", id: "link", onclick: link }, "실 연결하기")));
const input = h("input", { type: "number", id: "read", min: 0, max: 90, step: 1, inputmode: "numeric", onkeydown: (e) => e.key === "Enter" && checkRead() });
const readField = h("div", { class: "field wide" }, h("label", { class: "field-name", for: "read" }, "읽은 각도"), h("div", { class: "input-row" }, input, "°", h("button", { type: "button", class: "primary", id: "fix-read", onclick: checkRead }, "확인하기")));
const nextField = h("div", { class: "field wide" }, h("span", { class: "field-name" }, "이어서"), h("div", { class: "button-row" }));
const panels = [turnField.el, moveField.el, linkField, readField, nextField];

const el = canvas();
const zoom = canvas();
const labels = labelLayer();
const cheer = h("p", { class: "cheer", hidden: true }, "참 잘했어요!");
const lab = buildLab({
  id: "measure",
  main: { name: "측정기", label: "태양 고도 측정기", content: el, overlay: [labels, viewTools(() => view), cheer] },
  side: { name: "크게 보기", label: "지금 맞추는 곳을 크게 본 모습", content: zoom },
  readings: [["막대 길이", "stick"], ["그림자 길이", "shadow"], ["태양 고도", "alt"]],
  controls: [steps.el, h("div", { class: "field wide panel" }, panels), say],
});
const view = openScenes(
  (q) =>
    new MeasureView(el, q, labels, {
      onTurn: (deg) => set({ turn: Math.round(((state.base + deg + 360) % 360) * 2) / 2 }),
      onMove: (cm) => set({ move: Math.round(cm * 10) / 10 }),
    }),
);

function set(change) {
  Object.assign(state, change);
  update();
}

function tell(text, bad = false) {
  guide = { text, bad };
  update();
}

/** 새로 재기 시작한다. 막대만 서 있는 첫 단계부터 다시 밟는다. */
function start(task) {
  input.value = "";
  guide = { text: GUIDE[0] };
  set({ ...task, turn: task.base > 180 ? task.base - 110 : task.base + 110, move: 0, step: 1, linked: false, practice: !task.hour });
}

/** 어디에 태양이 있는지 모르는 채로 재는 연습 */
const practice = () => start({ stick: 1, alt: 28 + Math.floor(Math.random() * 40), base: 90 + Math.floor(Math.random() * 180), hour: null });

/** 앞 단계로 돌아가 다시 맞춘다. 뒤 단계에서 한 일은 지운다. */
function goTo(step) {
  if (step > state.step) return;
  guide = { text: GUIDE[step - 1] };
  set({ step, linked: state.linked && step === 4 });
}

function advance(step, praise, change = {}) {
  guide = { text: `${praise} ${GUIDE[step - 1]}` };
  set({ step, ...change });
}

function checkTurn() {
  const gap = Math.abs(off());
  if (gap < 2.5) advance(2, "그림자가 눈금 위에 올라왔어요.", { turn: state.base, move: 0 });
  else tell(gap < 10 ? "조금 어긋났어요. 그림자가 자의 가운데에 오도록 조금만 더 돌려요." : "그림자가 자를 벗어났어요. 자가 그림자와 나란해질 때까지 돌려요.", true);
}

function checkMove() {
  const gap = Math.abs(state.move - shadow());
  if (gap < 0.25) advance(3, "각도기의 중심이 그림자 끝과 만났어요.");
  else if (state.move < 2) tell("각도기가 막대 쪽에 있어요. 그림자의 끝까지 옮겨요.", true);
  else tell(gap < 1 ? "거의 맞았어요. 빨간 점을 그림자의 끝에 더 가까이 맞춰요." : "빨간 점이 그림자의 끝에 오도록 옮겨요.", true);
}

function link() {
  input.value = "";
  advance(4, "실을 팽팽하게 당겼어요.", { linked: true });
}

function checkRead() {
  const value = Number(input.value);
  const gap = Math.abs(value - state.alt);
  if (!input.value) return tell("읽은 각도를 숫자로 적어요.", true);
  if (gap > 1.3) return tell(gap <= 4 ? "아주 조금 달라요. 작은 눈금까지 세어 다시 읽어요." : "실이 지나는 눈금과 달라요. 왼쪽 밑변의 0부터 세어 읽어요.", true);
  if (!state.practice) {
    note.record[key(state)] = { read: value, shadow: state.move };
    note.save();
  }
  guide = { text: "막대와 그림자가 만든 작은 삼각형을 늘이면 태양까지 이어져요. 실과 그림자가 이루는 각이 태양 고도예요." };
  set({ step: 5, read: value });
  notebook.refresh();
}

const left = () => TASKS.filter((t) => !note.record[key(t)]);

function drawZoom() {
  const box = zoom.parentElement;
  const ratio = Math.min(2, devicePixelRatio);
  const w = box.clientWidth;
  const hgt = box.clientHeight;
  if (!w || !hgt) return;
  zoom.width = w * ratio;
  zoom.height = hgt * ratio;
  const g = zoom.getContext("2d");
  g.scale(ratio, ratio);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, w, hgt);
  const draw = [drawTop, drawTip, drawAngle][Math.min(state.step, 3) - 1];
  draw(g, w, hgt);
  g.fillStyle = "#14264f";
  g.font = "700 14px 'IBM Plex Sans KR', sans-serif";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillText(["위에서 본 모습", "그림자 끝을 크게 본 모습", "각도기를 크게 본 모습"][Math.min(state.step, 3) - 1], 12, 20);
}

const SHADE = "rgba(40,48,66,.55)";

function drawTop(g, w, hgt) {
  const cm = Math.min(w / 2 - 10, hgt / 2 - 6) / 27.8;
  g.save();
  g.translate(w / 2, hgt / 2 + 4);
  g.beginPath();
  g.arc(0, 0, cm * 27.8, 0, Math.PI * 2);
  g.fillStyle = "#f3f1ea";
  g.fill();
  g.strokeStyle = "#b98a55";
  g.lineWidth = 4;
  g.stroke();
  g.save();
  g.rotate((-off() * Math.PI) / 180);
  drawRuler(g, 0, -cm * 1.7, cm, cm * 3.4, 25, cm * 26.2);
  g.restore();
  g.fillStyle = SHADE;
  g.fillRect(0, -cm * 0.4, shadow() * cm, cm * 0.8);
  g.fillStyle = "#e4572e";
  g.beginPath();
  g.arc(0, 0, cm * 0.9, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawTip(g, w, hgt) {
  const cm = w / 8;
  const x0 = w / 2 - shadow() * cm; // 그림자의 끝을 가운데에 둔다
  const band = Math.min(hgt * 0.42, cm * 2.4);
  const y = hgt * 0.62 - band / 2;
  drawRuler(g, x0, y, cm, band, 25, cm * 26.2);
  g.fillStyle = SHADE;
  g.fillRect(x0, y + band / 2 - cm * 0.32, shadow() * cm, cm * 0.64);
  const x = x0 + state.move * cm;
  g.fillStyle = "#e02a1f";
  if (x > 0 && x < w) {
    g.fillRect(x - 1.5, 34, 3, y + band / 2 - 34);
    g.beginPath();
    g.arc(x, y + band / 2, 9, 0, Math.PI * 2);
    g.fill();
  } else {
    g.font = "700 16px 'IBM Plex Sans KR', sans-serif";
    g.textBaseline = "alphabetic";
    g.textAlign = x < 0 ? "left" : "right";
    g.fillText(x < 0 ? "◀ 각도기의 중심" : "각도기의 중심 ▶", x < 0 ? 12 : w - 12, y - 14);
  }
}

function drawAngle(g, w, hgt) {
  const cy = hgt - 24;
  const r = Math.min(w / 2 - 14, cy - 30);
  const cx = w / 2;
  drawProtractor(g, cx, cy, r);
  g.lineCap = "round";
  g.strokeStyle = "#5b6880";
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(0, cy);
  g.stroke();
  if (state.linked) {
    const a = Math.PI + (state.alt * Math.PI) / 180;
    g.strokeStyle = "#d8322a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12);
    g.stroke();
  }
  g.fillStyle = "#e02a1f";
  g.beginPath();
  g.arc(cx, cy, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#14264f";
  g.font = "500 13px 'IBM Plex Sans KR', sans-serif";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillText("그림자", 10, cy + 17);
}

function update() {
  view.setState({ ...state, off: off() });
  steps.set(state.step);
  steps.el.querySelectorAll("button").forEach((b, i) => {
    b.disabled = i + 1 > state.step;
    b.classList.toggle("done", i + 1 < state.step);
  });
  panels.forEach((p, i) => (p.hidden = i + 1 !== state.step));
  turnField.set(state.turn);
  moveField.set(state.move);
  say.textContent = guide.text;
  say.classList.toggle("bad", Boolean(guide.bad));
  cheer.hidden = state.step !== 5;
  lab.read("stick", `${state.stick * 10}cm`);
  lab.read("shadow", state.step > 2 ? `${state.move.toFixed(1)}cm` : "재기 전");
  lab.read("alt", state.step > 4 ? `${state.read}°` : "재기 전");
  if (state.step === 5) {
    const next = left()[0];
    nextField.lastChild.replaceChildren(
      next ? button(`${next.name}, ${next.stick * 10}cm 막대로 재기`, () => begin(next)) : button("기록 비교하기", () => { notebook.go(2); lab.showView("space"); }),
      h("button", { type: "button", class: "plain", id: "practice", onclick: practice }, "다른 태양으로 연습하기"),
    );
  }
  drawZoom();
}

/** 표의 한 칸을 처음부터 다시 잰다. */
function begin(task) {
  start(task);
  notebook.go(1);
}

const table = () =>
  recordTable(
    ["시각", "막대", "그림자", "태양 고도", ""],
    TASKS.map((t) => {
      const r = note.record[key(t)];
      return [t.name, `${t.stick * 10}cm`, r && `${r.shadow.toFixed(1)}cm`, r && `${r.read}°`, h("button", { type: "button", class: "again", onclick: () => begin(t) }, r ? "다시 재기" : "재기")];
    }),
  );

const notebook = new Notebook(lab.notebook, [
  guessPage(note, {
    title: "막대가 길어지면 태양 고도도 달라질까요?",
    text: "태양 고도는 태양이 지표면과 이루는 각이에요. 막대 끝과 그림자 끝을 실로 이으면 실과 그림자가 이루는 각이 태양 고도와 같아요. 같은 시각에 더 긴 막대를 쓰면 잰 값은 어떻게 될지 예상해 봐요.",
    options: ["더 커진다", "같다", "더 작아진다"],
  }),
  {
    name: "실험",
    build: (n) => [
      h("h2", {}, "태양 고도 재기"),
      h("p", {}, "장면 아래의 네 단계를 차례로 따라 하며 세 번 재요. 앞 단계의 단추를 누르면 돌아가서 다시 맞출 수 있어요."),
      table(),
      left().length === 0 && button("기록 비교하기", () => n.go(2)),
      h("p", { class: "small" }, "「다른 태양으로 연습하기」는 태양의 높이가 바뀐 채로 재는 연습이에요. 표에는 적지 않아요."),
    ],
  },
  {
    name: "기록",
    build: (n) => [
      h("h2", {}, "막대 길이와 태양 고도"),
      table(),
      left().length > 0
        ? [h("p", {}, `아직 ${left().length}번을 더 재야 해요.`), button("실험으로 돌아가기", () => n.go(1))]
        : [
            h("p", {}, note.guess === 1 ? "예상한 대로 같은 시각에는 막대 길이가 달라도 태양 고도가 같아요." : "예상과 달리 같은 시각에는 막대 길이가 달라도 태양 고도가 같아요."),
            h("p", {}, "막대가 길어지면 그림자도 같은 비율로 길어지기 때문이에요. 그리고 오전 10시보다 낮 12시의 태양 고도가 더 높고 그림자는 더 짧아요."),
            button("정리하기", () => n.go(3)),
          ],
    ],
  },
  wrapPage(note, {
    id: "measure",
    title: "태양 고도란 무엇일까요?",
    parts: [
      "태양 고도는 태양이 ",
      { options: ["지표면", "막대"], answer: "지표면" },
      "과 이루는 각이에요. 막대 끝과 ",
      { options: ["그림자 끝", "막대 아래"], answer: "그림자 끝" },
      "을 이은 실이 그림자와 이루는 각을 재면 돼요. 같은 시각에 막대 길이를 바꾸면 그림자 길이는 ",
      { options: ["달라지고", "그대로이고"], answer: "달라지고" },
      " 태양 고도는 ",
      { options: ["달라져요", "그대로예요"], answer: "그대로예요" },
      ".",
    ],
    quiz: [
      { text: "태양 고도를 잴 때는 측정기를 편평한 곳에 놓아야 해요.", answer: true, why: "측정판이 기울어지면 지표면과 이루는 각을 바르게 잴 수 없어요." },
      { text: "그림자가 짧을수록 태양 고도가 낮아요.", answer: false, why: "10cm 막대의 그림자는 오전 10시보다 낮 12시에 짧고, 이때 태양 고도가 더 높았어요." },
    ],
  }),
]);

start(left()[0] ?? TASKS[0]);
document.fonts?.ready.then(drawZoom);
run({ views: [view], update });
