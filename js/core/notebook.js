/** 예상, 실험, 기록, 정리로 이어지는 실험 노트의 틀과 되풀이해 쓰는 쪽들 */
import { LESSONS, lessonUrl } from "./lessons.js";

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

/** 이 탭에서만 남는 기록. 이름이나 답을 서버로 보내지 않는다. */
export function openNote(id, defaults) {
  const key = `season-lab:${id}`;
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(key)) ?? {};
  } catch {
    /* 저장소를 막아 둔 브라우저에서도 실험은 계속된다 */
  }
  const note = { guess: null, record: {}, blanks: [], checked: false, quiz: {}, ...defaults, ...saved };
  Object.defineProperty(note, "save", {
    value: () => {
      try {
        sessionStorage.setItem(key, JSON.stringify(note));
      } catch {
        /* 위와 같다 */
      }
    },
  });
  return note;
}

export class Notebook {
  /** pages: [{ name, build(notebook) => Node[] }] */
  constructor(root, pages, onChange = () => {}) {
    this.pages = pages;
    this.index = 0;
    this.onChange = onChange;
    this.flash = null;
    this.nav = h("nav", { class: "steps", "aria-label": "실험 순서" });
    this.page = h("div", { class: "page" });
    pages.forEach((p, i) => this.nav.append(h("button", { type: "button", onclick: () => this.go(i) }, `${i + 1} ${p.name}`)));
    root.replaceChildren(this.nav, this.page);
    this.go(0);
  }
  go(index) {
    this.index = index;
    [...this.nav.children].forEach((b, i) => (i === index ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    this.refresh();
    this.page.parentElement.scrollTop = 0;
    this.onChange(index);
  }
  refresh() {
    const box = this.page.parentElement;
    const top = box?.scrollTop ?? 0;
    this.page.replaceChildren(...this.pages[this.index].build(this).flat(Infinity).filter(Boolean));
    if (box) box.scrollTop = top;
  }
  /** 다음에 그릴 때 한 번만 보여 줄 알림 */
  say(text, bad = false) {
    this.flash = { text, bad };
    this.refresh();
  }
  message() {
    const f = this.flash;
    this.flash = null;
    return h("p", { class: `message ${f?.bad ? "bad" : "good"}`, role: "status" }, f?.text ?? "");
  }
}

export const button = (text, onclick, props = {}) => h("button", { type: "button", class: "primary", onclick, ...props }, text);

/** 하나를 고르는 물음 */
export function choice({ options, value, onPick }) {
  return h(
    "div",
    { class: "answers" },
    options.map((text, i) => h("button", { type: "button", "aria-pressed": String(value === i), onclick: () => onPick(i) }, text)),
  );
}

/** 첫 쪽: 실험하기 전에 예상을 고른다. */
export function guessPage(note, { title, text, options }) {
  return {
    name: "예상",
    build: (n) => [
      h("h2", {}, title),
      h("p", {}, text),
      choice({
        options,
        value: note.guess,
        onPick: (i) => {
          note.guess = i;
          note.save();
          n.refresh();
        },
      }),
      button("실험으로 확인하기", () => n.go(1), { disabled: note.guess === null }),
    ],
  };
}

/** 맞으면 O, 틀리면 X를 고르는 문제. 고른 뒤 까닭을 보여 준다. */
export function oxQuiz({ text, answer, why, value, onPick }) {
  const done = value !== undefined;
  const right = value === answer;
  return h(
    "div",
    { class: "quiz" },
    h("p", {}, text),
    h(
      "div",
      { class: "ox" },
      [true, false].map((v) => h("button", { type: "button", "aria-pressed": String(value === v), onclick: () => onPick(v) }, v ? "맞아요" : "아니에요")),
    ),
    h("p", { class: `message ${done ? (right ? "good" : "bad") : ""}`, role: "status" }, done ? `${right ? "맞았어요." : "다시 생각해 봐요."} ${why}` : ""),
  );
}

/** 빈칸을 골라 문장을 완성하는 정리 */
export function fillSentence({ parts, values, checked, onChange }) {
  const p = h("p", { class: "sentence" });
  let n = 0;
  for (const part of parts) {
    if (typeof part === "string") {
      p.append(part);
      continue;
    }
    const i = n++;
    const state = checked ? (values[i] === part.answer ? "good" : "bad") : "";
    p.append(
      h(
        "select",
        { class: `blank ${state}`, "aria-label": "알맞은 말 고르기", onchange: (e) => onChange(i, e.target.value) },
        h("option", { value: "" }, "고르기"),
        part.options.map((o) => h("option", { value: o, selected: values[i] === o }, o)),
      ),
    );
  }
  return p;
}

/** 마지막 쪽: 문장을 완성하고 헷갈리기 쉬운 생각을 확인한다. */
export function wrapPage(note, { id, title, parts, quiz }) {
  return {
    name: "정리",
    build: (n) => {
      const right = note.checked && parts.filter((p) => typeof p !== "string").every((p, i) => p.answer === note.blanks[i]);
      return [
        h("h2", {}, title),
        fillSentence({
          parts,
          values: note.blanks,
          checked: note.checked,
          onChange: (i, v) => {
            note.blanks[i] = v;
            note.checked = false;
            note.save();
          },
        }),
        button("확인하기", () => {
          note.checked = true;
          note.save();
          n.refresh();
        }),
        h("p", { class: `message ${right ? "good" : "bad"}`, role: "status" }, note.checked ? (right ? "문장을 완성했어요." : "붉은 칸을 다시 골라 봐요.") : ""),
        quizList(note, quiz, n),
        nextLesson(id),
      ];
    },
  };
}

export function quizList(note, quiz, n) {
  return quiz.map((q, i) =>
    oxQuiz({
      ...q,
      value: note.quiz[i],
      onPick: (v) => {
        note.quiz[i] = v;
        note.save();
        n.refresh();
      },
    }),
  );
}

export function nextLesson(id) {
  const next = LESSONS[LESSONS.findIndex((l) => l.id === id) + 1];
  return next && h("p", { class: "next" }, h("a", { href: lessonUrl(next.id) }, `다음: ${next.span} ${next.title}`));
}

/** 줄과 칸으로 된 기록표. rows: [[머리글, 칸...]], 칸은 글자나 [큰 글자, 작은 글자] */
export function recordTable(head, rows) {
  return h(
    "table",
    { class: "record" },
    h("thead", {}, h("tr", {}, head.map((t) => h("th", { scope: "col" }, t)))),
    h("tbody", {}, rows.map(([name, ...cells]) => h("tr", {}, h("th", { scope: "row" }, name), cells.map((c) => h("td", {}, Array.isArray(c) ? [c[0], h("small", {}, c[1])] : (c ?? "")))))),
  );
}
