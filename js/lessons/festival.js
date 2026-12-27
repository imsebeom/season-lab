/** 10~11차시. 계절의 특징을 조사해 축제를 계획하고 포스터를 만든다. */
import { VillageView } from "../core/village.js";
import { FESTIVAL } from "../core/festival-data.js";
import { noonAltitude, dayLength, formatDuration, shadowLength, TILT } from "../core/astro.js";
import { buildLab, canvas, openScenes, run, seasonSlider, SEASONS, viewTools, VILLAGE_MODES } from "../core/lab.js";
import { Notebook, openNote, button, h } from "../core/notebook.js";

const state = { orbitDeg: 0, hour: 12, tiltDeg: TILT };
const note = openNote("festival", { season: null, title: "", place: "", acts: [], facts: [] });
if (note.season) state.orbitDeg = SEASONS.find((s) => s.id === note.season).orbit;

const orbit = seasonSlider({ onInput: (v) => { state.orbitDeg = v; update(); } });
const hourButtons = h(
  "div",
  { class: "choice", role: "group", "aria-label": "축제 시각" },
  [[9, "아침"], [12, "낮"], [17, "늦은 오후"], [21, "밤"]].map(([v, t]) => h("button", { type: "button", "data-hour": v, onclick: () => { state.hour = v; update(); } }, t)),
);

const el = canvas();
const card = h("div", { class: "season-card" });
const lab = buildLab({
  id: "festival",
  main: { name: "마을 보기", label: "축제가 열릴 마을", content: el, overlay: [viewTools(() => view, VILLAGE_MODES)] },
  side: { name: "계절 카드", label: "지금 계절의 특징", content: card },
  readings: [["남중 고도", "alt"], ["낮의 길이", "day"], ["10cm 막대 그림자", "shadow"]],
  controls: [orbit.el, h("div", { class: "field wide" }, h("span", { class: "field-name" }, "축제 시각"), hourButtons)],
});
const view = openScenes((q) => new VillageView(el, q));

/** 슬라이더가 어디에 있든 가장 가까운 계절을 알려 준다. */
const nowSeason = () => SEASONS[Math.round(state.orbitDeg / 90) % 4];

function update() {
  view.setState(state);
  orbit.set(state.orbitDeg);
  for (const b of hourButtons.children) b.setAttribute("aria-pressed", String(Number(b.dataset.hour) === state.hour));
  const s = nowSeason();
  const f = FESTIVAL[s.id];
  const alt = noonAltitude(state.orbitDeg);
  lab.read("alt", `${alt.toFixed(1)}°`);
  lab.read("day", formatDuration(dayLength(state.orbitDeg)));
  lab.read("shadow", `${shadowLength(10, alt).toFixed(1)}cm`);
  card.replaceChildren(
    h("h2", { style: `color: ${s.color}` }, s.name),
    h("dl", {}, h("dt", {}, "자연의 모습"), h("dd", {}, f.nature), h("dt", {}, "이 무렵의 절기"), h("dd", {}, f.days), h("dt", {}, "태양"), h("dd", {}, `${f.facts[0]}.`)),
  );
}

const chosen = () => SEASONS.find((s) => s.id === note.season);

function pickSeason(s, n) {
  if (note.season !== s.id) Object.assign(note, { season: s.id, acts: [], facts: [], title: "" });
  note.save();
  state.orbitDeg = s.orbit;
  update();
  n.refresh();
}

const toggle = (list, value, max) => (list.includes(value) ? list.filter((v) => v !== value) : list.length < max ? [...list, value] : list);

function checks(name, options, key, max, n) {
  return h(
    "fieldset",
    { class: "checks" },
    h("legend", {}, name),
    options.map((text) =>
      h("label", {}, h("input", { type: "checkbox", checked: note[key].includes(text), disabled: !note[key].includes(text) && note[key].length >= max, onchange: () => { note[key] = toggle(note[key], text, max); note.save(); n.refresh(); } }), h("span", {}, text)),
    ),
  );
}

const text = (id, name, placeholder, max) =>
  h("p", { class: "text-row" }, h("label", { for: id }, name), h("input", { type: "text", id, maxlength: max, placeholder, value: note[id], oninput: (e) => { note[id] = e.target.value; note.save(); } }));

/** 과학 내용 보기: 고른 계절의 것 둘과 다른 계절의 것 둘을 섞는다. */
function factOptions(s) {
  const other = { spring: "winter", summer: "winter", autumn: "summer", winter: "summer" }[s.id];
  const [a, b] = FESTIVAL[s.id].facts;
  const [c, d] = FESTIVAL[other].facts;
  return [c, a, b, d];
}
const factsRight = () => note.facts.length === 2 && note.facts.every((f) => FESTIVAL[note.season].facts.includes(f));

function drawPoster() {
  const s = chosen();
  const W = 1200;
  const H = 1697;
  const c = canvas();
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  g.drawImage(view.snapshot(W, 860), 0, 0);
  g.fillStyle = s.color;
  g.fillRect(0, 860, W, H - 860);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  let size = 118;
  const title = note.title.trim() || FESTIVAL[s.id].themes[0];
  do g.font = `400 ${size}px 'Do Hyeon', sans-serif`;
  while (g.measureText(title).width > W - 130 && (size -= 4) > 40);
  g.fillText(title, W / 2, 1000);
  g.font = "500 40px 'IBM Plex Sans KR', sans-serif";
  g.fillText([`${s.name}`, note.place.trim() || "우리 학교 운동장"].join("  |  "), W / 2, 1070);
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(70, 1115, W - 140, 510, 18);
  g.fill();
  g.textAlign = "left";
  const block = (name, items, y) => {
    g.fillStyle = s.color;
    g.font = "700 40px 'IBM Plex Sans KR', sans-serif";
    g.fillText(name, 120, y);
    g.fillStyle = "#14264f";
    g.font = "500 34px 'IBM Plex Sans KR', sans-serif";
    items.forEach((t, i) => g.fillText(t, 120, y + 56 + i * 50));
  };
  block("이런 활동을 해요", note.acts, 1185);
  block("이 계절의 과학", note.facts, 1440);
  return c;
}

const notebook = new Notebook(lab.notebook, [
  {
    name: "조사",
    build: (n) => [
      h("h2", {}, "어느 계절의 축제를 열까요?"),
      h("p", {}, "계절 슬라이더를 옮기며 자연의 모습과 태양의 특징을 살펴보고, 축제를 열 계절을 골라요."),
      h("div", { class: "answers" }, SEASONS.map((s) => h("button", { type: "button", "data-season": s.id, "aria-pressed": String(note.season === s.id), onclick: () => pickSeason(s, n) }, `${s.name}: ${FESTIVAL[s.id].nature}`))),
      button("축제 계획하기", () => n.go(1), { disabled: !note.season }),
    ],
  },
  {
    name: "계획",
    build: (n) => {
      const s = chosen();
      if (!s) return [h("h2", {}, "축제 계획하기"), h("p", {}, "먼저 축제를 열 계절을 골라요."), button("계절 고르러 가기", () => n.go(0))];
      const f = FESTIVAL[s.id];
      return [
        h("h2", {}, `${s.name} 축제 계획하기`),
        text("title", "축제 이름", f.themes[0], 16),
        text("place", "여는 곳", "우리 학교 운동장", 16),
        checks("활동을 세 가지까지 골라요", f.acts, "acts", 3, n),
        checks("이 계절에 맞는 과학 내용 두 가지를 골라요", factOptions(s), "facts", 2, n),
        note.facts.length === 2 && !factsRight() && h("p", { class: "message bad", role: "status" }, `${s.name}의 태양과 맞지 않는 내용이 있어요. 계절 카드와 아래 값을 다시 살펴봐요.`),
        button("포스터 만들기", () => n.go(2), { disabled: !(note.acts.length && factsRight()) }),
      ];
    },
  },
  {
    name: "포스터",
    build: (n) => {
      if (!chosen() || !note.acts.length || !factsRight()) return [h("h2", {}, "축제 포스터"), h("p", {}, "계획을 마치면 포스터가 만들어져요."), button("계획으로 돌아가기", () => n.go(1))];
      const poster = drawPoster();
      poster.className = "poster";
      poster.setAttribute("role", "img");
      poster.setAttribute("aria-label", "내가 만든 축제 포스터");
      return [
        h("h2", {}, "축제 포스터"),
        h("p", {}, "지금 보는 마을 장면이 포스터 그림이 돼요. 계절, 시각, 시점을 바꾸고 다시 그려 봐요."),
        h("p", { class: "button-row" }, button("그림으로 저장하기", () => poster.toBlob((b) => {
          const a = h("a", { href: URL.createObjectURL(b), download: `${note.title.trim() || "계절 축제"} 포스터.png` });
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        })), h("button", { type: "button", class: "plain", onclick: () => n.refresh() }, "다시 그리기")),
        poster,
      ];
    },
  },
  {
    name: "발표",
    build: (n) => {
      const s = chosen();
      return [
        h("h2", {}, "친구들에게 소개하기"),
        h("p", {}, "포스터를 보여 주며 아래 순서로 이야기해요."),
        h("ol", { class: "how" }, h("li", {}, `우리 모둠이 고른 계절은 ${s ? s.name : "(계절)"}이에요.`), h("li", {}, `축제에서는 ${note.acts.length ? note.acts.join(", ") : "(활동)"}을 해요.`), h("li", {}, "이 계절에는 태양의 남중 고도와 낮의 길이가 어떤지 설명해요."), h("li", {}, "그 특징이 축제 활동과 어떻게 이어지는지 말해요.")),
        h("h3", {}, "들을 때 살펴볼 점"),
        h("ul", { class: "how" }, h("li", {}, "계절의 특징이 과학 내용과 맞나요?"), h("li", {}, "활동이 그 계절에 어울리나요?"), h("li", {}, "까닭을 알기 쉽게 설명했나요?")),
        h("p", { class: "small" }, "적은 내용은 이 탭에만 남고 다른 곳으로 보내지 않아요. 탭을 닫기 전에 포스터를 저장해요."),
        h("p", { class: "next" }, h("a", { href: "solar.html" }, "다음: 12~13차시 태양광 발전기와 단원 정리")),
      ];
    },
  },
]);

run({ views: [view], update });
