/** 차시 화면의 공통 틀: 머리띠, 큰 장면, 작은 장면, 조작부, 실험 노트 */
import { h } from "./notebook.js";
import { LESSONS } from "./lessons.js";
import { pickQuality, FrameGovernor } from "./quality.js";
import { SEASONS } from "./seasons.js";

export { SEASONS };

export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];

export function mountHeader(id) {
  const lesson = LESSONS.find((l) => l.id === id);
  document.title = `${lesson.title} | 계절 실험실`;
  const bar = h(
    "header",
    { class: "bar" },
    h("p", { class: "bar-name" }, "계절 실험실"),
    h("p", { class: "bar-lesson" }, lesson.span),
    h("h1", {}, lesson.title),
    h("a", { class: "bar-home", href: "../index.html" }, "홈으로"),
  );
  document.body.prepend(bar);
}

/**
 * main, side: { name 탭 이름, label 설명, content 장면 요소, overlay 위에 얹을 요소들 }
 * split은 장면이 옆모습과 측정판 두 칸으로 나뉘었는지를 뜻한다.
 * readings: [[이름, 열쇠]] 작은 장면 아래에 보일 값
 */
export function buildLab({ id, main, side, readings = [], controls }) {
  mountHeader(id);
  const values = {};
  const show = (name) => {
    lab.dataset.view = name;
    for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.show === name));
  };
  const tab = (key, text) => h("button", { type: "button", "data-show": key, "aria-pressed": String(key === "space"), onclick: () => show(key) }, text);
  const tabs = h("div", { class: "views", role: "group", "aria-label": "보는 장면" }, tab("space", main.name), tab("ground", side.name));
  const notebook = h("section", { class: "notebook", id: "notebook", "aria-label": "실험 노트" });
  const lab = h(
    "main",
    { class: "lab", "data-view": "space" },
    tabs,
    h("section", { class: `space ${main.split ? "split" : ""}`, "aria-label": main.label }, main.content, main.overlay),
    h(
      "section",
      { class: "ground", "aria-label": side.label },
      h("div", { class: `ground-scene ${side.split ? "split" : ""}` }, side.content, side.overlay),
      h("dl", { class: "readings" }, readings.map(([name, key]) => h("div", {}, h("dt", {}, name), (values[key] = h("dd", { id: `r-${key}` }))))),
    ),
    h("div", { class: "scroll" }, h("section", { class: "controls", "aria-label": "실험 조작" }, controls), notebook),
  );
  document.body.append(lab);
  return { notebook, showView: show, read: (key, text) => (values[key].textContent = text) };
}

export const canvas = () => document.createElement("canvas");
export const labelLayer = () => h("div", { class: "labels", "aria-hidden": "true" });

/**
 * 장면 위에 얹는 시점 단추. 끌기, 휠, 두 손가락으로도 같은 일을 할 수 있다.
 * getView는 장면을 돌려주는 함수, modes는 [[이름, 글자]]다.
 */
export function viewTools(getView, modes = []) {
  const zoom = (k) => (getView().zoomBy ? getView().zoomBy(k) : getView().view.zoom(k));
  const picks = modes.map(([v, text], i) =>
    h("button", { type: "button", "data-camera": v, "aria-pressed": String(i === 0), onclick: () => {
      getView().setMode(v);
      picks.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.camera === v)));
    } }, text),
  );
  return h(
    "div",
    { class: "camera" },
    picks.length > 0 && h("div", { role: "group", "aria-label": "보는 곳" }, picks),
    h(
      "div",
      { role: "group", "aria-label": "시점" },
      h("button", { type: "button", "data-zoom": "in", "aria-label": "가까이", title: "가까이", onclick: () => zoom(0.8) }, "+"),
      h("button", { type: "button", "data-zoom": "out", "aria-label": "멀리", title: "멀리", onclick: () => zoom(1.25) }, "−"),
      h("button", { type: "button", "data-zoom": "reset", onclick: () => getView().resetView() }, "처음 시점"),
    ),
  );
}

export const VILLAGE_MODES = [["village", "마을 보기"], ["sun", "태양 보기"]];

/** 위에서 본 측정판의 방위와 이름 */
export const planMarks = () => h("div", { class: "plan", "aria-hidden": "true" }, [["북", "n"], ["남", "s"], ["동", "e"], ["서", "w"]].map(([t, c]) => h("span", { class: `way ${c}` }, t)), h("span", { class: "plan-name" }, "위에서 본 측정판 (cm)"));

/** 여럿 가운데 하나를 고르는 단추 줄. options: [[값, 글자]] */
export function choiceField({ name, options, value, onPick, wide = false, attr = "option" }) {
  const id = `f-${attr}`;
  const buttons = options.map(([v, text]) => h("button", { type: "button", [`data-${attr}`]: String(v), "aria-pressed": String(v === value), onclick: () => onPick(v) }, text));
  return {
    el: h("div", { class: `field ${wide ? "wide" : ""}` }, h("span", { class: "field-name", id }, name), h("div", { class: "choice", role: "group", "aria-labelledby": id }, buttons)),
    set: (v) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[attr] === String(v)))),
  };
}

export const seasonField = (props) => choiceField({ name: "계절", options: SEASONS.map((s) => [s.id, s.name]), attr: "place", ...props });

export function rangeField({ id, name, min, max, step, value, format, onInput, action, wide = false }) {
  const out = h("output", {}, format(value));
  const input = h("input", { type: "range", id, min, max, step, value, oninput: (e) => onInput(Number(e.target.value)) });
  const extra = action && h("button", { type: "button", id: action.id, onclick: action.onclick }, action.text);
  return {
    el: h("div", { class: `field ${wide ? "wide" : ""}` }, h("label", { class: "field-name", for: id }, name, " ", out), h("div", { class: "slide" }, input, extra)),
    set: (v) => {
      input.value = v;
      out.textContent = format(v);
    },
    action: extra,
  };
}

/** 계절 자리에 정확히 놓였으면 그 계절을, 아니면 undefined를 돌려준다. */
export const seasonAt = (orbitDeg) => SEASONS.find((s) => Math.abs(((s.orbit - orbitDeg + 540) % 360) - 180) < 1);

/** 봄에서 다시 봄까지 이어지는 슬라이더. 계절 이름을 눌러도 옮겨진다. */
export function seasonSlider({ name = "계절", onInput, onJump = onInput, action }) {
  const input = h("input", {
    type: "range", id: "orbit", min: 0, max: 360, step: 1, value: 0,
    oninput: (e) => {
      const v = Number(e.target.value);
      const near = Math.round(v / 90) * 90; // 계절 자리 가까이에서는 딱 맞게 붙인다
      onInput((Math.abs(v - near) <= 5 ? near : v) % 360);
    },
  });
  const buttons = SEASONS.map((s) => h("button", { type: "button", "data-place": s.id, onclick: () => onJump(s.orbit) }, s.name));
  const extra = action && h("button", { type: "button", class: "plain", id: action.id, onclick: action.onclick }, action.text);
  return {
    el: h(
      "div",
      { class: "field wide" },
      h("label", { class: "field-name", for: "orbit" }, name),
      h("div", { class: "season-row" }, h("div", { class: "season-slide" }, input, h("div", { class: "ticks" }, buttons, h("span", { "aria-hidden": "true" }, "다시 봄"))), extra),
    ),
    set: (v) => {
      // 오른쪽 끝까지 민 손잡이가 왼쪽 끝으로 튀지 않게 한다
      if (!(v === 0 && Number(input.value) >= 355)) input.value = v;
      const now = seasonAt(v);
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.place === now?.id)));
    },
    action: extra,
  };
}

let quality;

/** 장면을 만들지 못하면 까닭을 화면에 알린다. */
export function openScenes(make) {
  try {
    const probe = document.createElement("canvas").getContext("webgl2");
    quality = pickQuality(probe?.getParameter(probe.MAX_TEXTURE_SIZE) ?? 2048);
    return make(quality);
  } catch (error) {
    $(".space")?.replaceChildren(h("p", { class: "fail" }, "이 기기에서는 3D 장면을 열 수 없습니다. 브라우저를 최신판으로 바꾸거나 다른 기기에서 열어 주세요."));
    throw error;
  }
}

/** 화면 크기 변화와 매 프레임 그리기를 맡는다. */
export function run({ views, update, tick = () => {}, watch = $(".lab") }) {
  // 「선명하게」를 직접 골랐으면 느려도 그대로 둔다
  const governor = new FrameGovernor(() => quality.keep || views.forEach((v) => v.lowerResolution?.()));
  let last = performance.now();
  const frame = (now) => {
    const ms = now - last;
    last = now;
    governor.tick(ms);
    const dt = Math.min(ms, 100) / 1000;
    tick(dt);
    for (const v of views) v.render(dt);
    requestAnimationFrame(frame);
  };
  const resize = () => {
    for (const v of views) v.resize();
    update();
  };
  new ResizeObserver(resize).observe(watch);
  // 태블릿은 다른 앱에 다녀오면 그래픽 장치를 거두어 가기도 한다. 돌려받으면 다시 그린다
  for (const v of views) v.canvas.addEventListener("webglcontextrestored", () => requestAnimationFrame(resize));
  update();
  resize();
  requestAnimationFrame(frame);
  document.documentElement.dataset.ready = "true";
}
