/** 기록을 보여 주는 꺾은선그래프와 막대그래프(SVG) */
const NS = "http://www.w3.org/2000/svg";

function el(tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

/**
 * x: { labels } 고르게 놓을 가로 눈금, 또는 { min, max, ticks: [[값, 글자]] }
 * series: [{ name, color, dash, points: [[x, y]], dots }]
 */
export function lineChart({ title, height = 170, width = 420, x, y, series, cursor, caption, hideX = false, legend = series.length > 1 }) {
  const L = 46;
  const R = 14;
  const T = caption ? 22 : 12;
  const foot = legend ? 46 : hideX ? 8 : 26;
  const B = height - foot;
  const lo = x.labels ? -0.3 : x.min;
  const hi = x.labels ? x.labels.length - 0.7 : x.max;
  const px = (v) => L + ((v - lo) / (hi - lo)) * (width - L - R);
  const py = (v) => B - ((v - y.min) / (y.max - y.min)) * (B - T);
  const svg = el("svg", { class: "graph", viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": title });
  if (caption) svg.append(el("text", { x: L, y: 13, fill: caption.color, class: "caption" }, title));
  for (const v of y.ticks) {
    svg.append(el("line", { x1: L, x2: width - R, y1: py(v), y2: py(v), class: "grid" }));
    svg.append(el("text", { x: L - 6, y: py(v) + 4, "text-anchor": "end" }, `${v}${y.unit}`));
  }
  const ticks = x.labels ? x.labels.map((t, i) => [i, t]) : x.ticks;
  if (!hideX) for (const [v, t] of ticks) svg.append(el("text", { x: px(v), y: B + 18, "text-anchor": "middle" }, t));
  for (const s of series) {
    if (s.points.length > 1) {
      svg.append(el("polyline", { points: s.points.map(([a, b]) => `${px(a)},${py(b)}`).join(" "), fill: "none", stroke: s.color, "stroke-width": s.faint ? 2 : 3, "stroke-opacity": s.faint ? 0.5 : 1, "stroke-linejoin": "round", "stroke-dasharray": s.dash ?? "none" }));
    }
    if (s.dots !== false) for (const [a, b] of s.points) svg.append(el("circle", { cx: px(a), cy: py(b), r: 4.5, fill: s.color }));
  }
  if (cursor) {
    svg.append(el("line", { x1: px(cursor.x), x2: px(cursor.x), y1: T, y2: B, class: "cursor" }));
    if (cursor.y !== undefined) svg.append(el("circle", { cx: px(cursor.x), cy: py(cursor.y), r: 6.5, class: "cursor-dot" }));
  }
  if (legend) {
    let at = L;
    for (const s of series) {
      svg.append(el("line", { x1: at, x2: at + 24, y1: height - 9, y2: height - 9, stroke: s.color, "stroke-width": 3, "stroke-dasharray": s.dash ?? "none" }));
      svg.append(el("text", { x: at + 30, y: height - 4 }, s.name));
      at += 48 + s.name.length * 13.5;
    }
  }
  return svg;
}

/** items: [{ name, value, text, color }] */
export function barChart({ title, width = 420, items, max }) {
  const row = 40;
  const svg = el("svg", { class: "graph", viewBox: `0 0 ${width} ${items.length * row}`, role: "img", "aria-label": title });
  items.forEach((d, i) => {
    const y = i * row;
    svg.append(el("text", { x: 0, y: y + 25 }, d.name));
    svg.append(el("rect", { x: 118, y: y + 8, width: Math.max(2, ((width - 200) * d.value) / max), height: 24, rx: 3, fill: d.color }));
    svg.append(el("text", { x: 126 + ((width - 200) * d.value) / max, y: y + 25 }, d.text));
  });
  return svg;
}
