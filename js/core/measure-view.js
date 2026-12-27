/**
 * 태양 고도 측정기. 자를 그림자에 맞추고, 그림자 끝에 각도기를 놓고, 실을 이어 각을 읽는다.
 * 그림자가 늘 오른쪽(+x)으로 놓이도록 측정판을 돌려 둔 상태로 본다. 길이 1은 10cm다.
 */
import * as THREE from "three";
import { Stage, Tube } from "./stage.js";
import { makeSunlight, setSunlight } from "./nature.js";
import { FAR, Horizon, skyShot } from "./horizon.js";

const rad = THREE.MathUtils.degToRad;
const RULER = 2.5; // 25cm 자
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;

export class MeasureView extends Stage {
  /** onTurn은 자를 끌 때 그림자와 벌어진 각도(도)를, onMove는 각도기를 끌 때 자의 눈금(cm)을 받는다. */
  constructor(canvas, quality, layer, { onTurn, onMove }) {
    super(canvas, quality, { fov: 27, orbit: { min: 1.5, max: 26, floor: 0.12 } });
    this.horizon = new Horizon(this.scene, { height: -0.62, onLoad: () => (this.dirty = true) });
    this.light = makeSunlight({ size: 3.4, distance: 12, mapSize: quality.shadow });
    this.scene.add(this.light, this.light.target, new THREE.HemisphereLight(0xcfe2ff, 0x8a8a66, 1.6));
    this.#addTable();
    this.thread = new Tube(this.scene, 0xd8322a, 0.012);
    this.ray = new Tube(this.scene, 0xffd23e, 0.014, 0.95);
    this.ground = new Tube(this.scene, 0xffd23e, 0.014, 0.95);
    this.drop = new Tube(this.scene, 0xffd23e, 0.3, 0.6);
    this.arc = new Tube(this.scene, 0xffffff, 0.017);
    this.angleLabel = this.addLabel(layer, "", "label-angle", () => this.anglePoint);
    // 뒤로 돌아가면 각도기의 좌우가 바뀌어 읽기 어렵다
    this.view.controls.minAzimuthAngle = -rad(75);
    this.view.controls.maxAzimuthAngle = rad(75);
    this.state = { step: 1, stick: 1, alt: 45, off: 60, move: 0, linked: false };
    this.pull = 0; // 실이 팽팽해진 정도
    this.#listen(onTurn, onMove);
  }

  #addTable() {
    const shade = (m, parent = this.scene) => {
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.7 });
    shade(new THREE.Mesh(new THREE.CylinderGeometry(2.86, 2.9, 0.12, 96), wood)).position.y = -0.066;
    shade(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 0.5, 40), wood)).position.y = -0.37;
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.78, 96), new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.9 }));
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    this.scene.add(top);
    this.stick = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1, 24), new THREE.MeshStandardMaterial({ color: 0xe4572e, roughness: 0.45 })));

    this.ruler = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(RULER + 0.12, 0.34).rotateX(-Math.PI / 2).translate(RULER / 2, 0.013, 0), new THREE.MeshStandardMaterial({ map: rulerTexture(), roughness: 0.75 }));
    face.receiveShadow = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(RULER + 0.12, 0.012, 0.34).translate(RULER / 2, 0.006, 0), new THREE.MeshStandardMaterial({ color: 0xe3b92c, roughness: 0.6 }));
    this.protractor = makeProtractor();
    const knob = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.3, emissive: 0x7a4a00 });
    this.knob = shade(new THREE.Mesh(new THREE.SphereGeometry(0.075, 28, 20), knob), this.ruler);
    this.knob.position.set(RULER, 0.07, 0);
    this.ruler.add(body, face, this.protractor);
    this.scene.add(this.ruler);
  }

  #listen(onTurn, onMove) {
    const ray = new THREE.Raycaster();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const at = (e) => {
      const r = this.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
      return ray.ray.intersectPlane(floor, hit);
    };
    let dragging = false;
    // 자의 끝이나 각도기의 중심 가까이를 누르면 도구를, 다른 곳을 누르면 시점을 움직인다
    const near = (e) => {
      if (this.state.step > 2) return false;
      const r = this.canvas.getBoundingClientRect();
      const p = (this.state.step === 1 ? this.knob : this.protractor).getWorldPosition(new THREE.Vector3()).project(this.camera);
      return Math.hypot(((p.x + 1) / 2) * r.width - (e.clientX - r.left), ((1 - p.y) / 2) * r.height - (e.clientY - r.top)) < 44;
    };
    this.canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (!near(e)) return;
        e.stopImmediatePropagation(); // 시점 조작이 함께 움직이지 않게 먼저 받는다
        dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
      },
      { capture: true },
    );
    this.canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return void (this.canvas.style.cursor = near(e) ? "pointer" : "grab");
      const p = at(e);
      if (!p) return;
      if (this.state.step === 1) onTurn(THREE.MathUtils.radToDeg(Math.atan2(-p.z, p.x)));
      else onMove(THREE.MathUtils.clamp(p.x * 10, 0, RULER * 10));
    });
    for (const t of ["pointerup", "pointercancel"]) this.canvas.addEventListener(t, () => (dragging = false));
  }

  /**
   * step 1~4는 재는 단계, 5는 다 잰 모습이다.
   * stick 막대 길이(10cm가 1), alt 태양 고도, off 자가 그림자에서 벗어난 각도, move 각도기의 자리(cm), linked 실을 이었는지
   */
  setState(next) {
    const before = this.state;
    this.state = { ...next };
    const { step, stick, alt, off, move, linked } = next;
    const dir = new THREE.Vector3(-Math.cos(rad(alt)), Math.sin(rad(alt)), 0);
    this.horizon.setSun(dir, alt);
    setSunlight(this.light, dir, alt, 12);
    this.stick.scale.y = stick;
    this.stick.position.y = stick / 2;
    this.ruler.rotation.y = rad(off);
    this.knob.visible = step === 1;
    this.protractor.visible = step > 1;
    this.protractor.position.set(move / 10, 0.014, -0.014);
    if (!linked) this.pull = 0;
    else if (!before.linked) this.pull = STILL ? 1 : 0.001;
    this.thread.radius = step === 4 ? 0.0045 : 0.012; // 눈금을 읽을 때는 가까이서 보므로 가늘게 그린다
    this.#drawThread();
    this.#drawTriangle(step === 5);
    if (this.width && (step !== before.step || stick !== before.stick)) this.#glide();
    this.dirty = true;
  }

  #drawThread() {
    if (!this.pull) return this.thread.set(null);
    const from = new THREE.Vector3(0, this.state.stick, 0);
    const to = new THREE.Vector3(this.state.move / 10, 0.016, 0);
    if (this.pull === 1) return this.thread.set([from, to]);
    const middle = from.clone().add(to).multiplyScalar(0.5);
    middle.y -= 0.3 * this.state.stick * (1 - this.pull) ** 2;
    this.thread.set(new THREE.QuadraticBezierCurve3(from, middle, to).getPoints(16));
  }

  /** 태양, 태양 바로 아래의 땅, 그림자 끝이 만드는 큰 삼각형 */
  #drawTriangle(on) {
    const { alt, move } = this.state;
    this.anglePoint = null;
    if (!on) {
      for (const t of [this.ray, this.ground, this.drop, this.arc]) t.set(null);
      return;
    }
    const tip = new THREE.Vector3(move / 10, 0.02, 0);
    const c = Math.cos(rad(alt));
    const s = Math.sin(rad(alt));
    this.ray.set([tip, new THREE.Vector3(-c * FAR, s * FAR, 0)]);
    this.ground.set([tip, new THREE.Vector3(-c * FAR, 0.02, 0)]);
    this.drop.set([new THREE.Vector3(-c * FAR, 0, 0), new THREE.Vector3(-c * FAR, s * FAR, 0)]);
    this.arc.set(Array.from({ length: 20 }, (_, i) => new THREE.Vector3(tip.x - Math.cos(rad((alt * i) / 19)) * 0.6, 0.02 + Math.sin(rad((alt * i) / 19)) * 0.6, 0)));
    this.angleLabel.el.textContent = `태양 고도 ${Math.round(alt)}°`;
    this.anglePoint = tip.clone().add(new THREE.Vector3(0.1, 0.75, 0));
  }

  /** 단계마다 잘 보이는 시점 */
  #pose(aspect) {
    const { step, stick, alt } = this.state;
    if (step === 5) return skyShot({ aspect, flat: new THREE.Vector3(-1, 0, 0), top: Math.max(48, alt + 8), side: -1, distance: 5, height: 1.5 });
    const fov = 27;
    const v = Math.tan(rad(fov) / 2);
    const from = (target, dist, lift) => ({ fov, target, position: target.clone().add(new THREE.Vector3(0, Math.sin(rad(lift)) * dist, Math.cos(rad(lift)) * dist)) });
    if (step === 1) return from(new THREE.Vector3(0, 0.1, 0), Math.max(2.55 / v, 3.05 / (v * aspect)), 48);
    const tip = stick / Math.tan(rad(alt));
    if (step === 4) return from(new THREE.Vector3(tip, 0.36, 0), Math.max(0.56 / v, 0.82 / (v * aspect)), 6);
    return from(new THREE.Vector3(tip / 2 + 0.15, stick * 0.42, 0), Math.max((stick * 0.62 + 0.35) / v, (tip / 2 + 0.95) / (v * aspect)), 20);
  }

  #glide() {
    if (STILL) return this.resetView();
    this.move = { from: { position: this.camera.position.clone(), target: this.view.controls.target.clone(), fov: this.camera.fov }, t: 0 };
    this.view.moved = false;
  }

  fit(aspect) {
    this.move = null;
    this.#place(this.#pose(aspect));
  }

  #place({ position, target, fov }) {
    this.camera.fov = fov;
    this.view.around(position, target);
    this.dirty = true;
  }

  render(dt) {
    if (this.pull > 0 && this.pull < 1) {
      this.pull = Math.min(1, this.pull + dt / 0.9);
      this.#drawThread();
      this.dirty = true;
    }
    if (this.view.moved) this.move = null; // 학생이 시점을 잡으면 따라 움직이지 않는다
    if (this.move) {
      const { from } = this.move;
      const to = this.#pose(this.width / this.height);
      this.move.t = Math.min(1, this.move.t + dt / 1.1);
      const k = THREE.MathUtils.smootherstep(this.move.t, 0, 1);
      const done = this.move.t === 1;
      this.#place({ position: from.position.clone().lerp(to.position, k), target: from.target.clone().lerp(to.target, k), fov: THREE.MathUtils.lerp(from.fov, to.fov, k) });
      if (done) this.move = null;
    }
    super.render(dt);
  }
}

/** 25cm 자. 눈금은 앞쪽 가장자리에, 숫자는 뒤쪽에 적어 가운데에 놓이는 그림자를 비켜난다. */
function rulerTexture() {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = Math.round((4096 * 0.34) / (RULER + 0.12));
  const g = c.getContext("2d");
  drawRuler(g, (0.06 / (RULER + 0.12)) * c.width, 0, c.width / ((RULER + 0.12) * 10), c.height, RULER * 10, c.width);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** x0은 0cm의 자리, cm는 1cm의 너비, h는 자의 폭 */
export function drawRuler(g, x0, y, cm, h, count, width) {
  g.fillStyle = "#ffe98a";
  g.fillRect(x0 - (width - count * cm) / 2, y, width, h);
  g.fillStyle = "#14264f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 ${h * 0.3}px 'IBM Plex Sans KR', sans-serif`;
  for (let mm = 0; mm <= count * 10; mm++) {
    const long = mm % 10 === 0 ? 0.36 : mm % 5 === 0 ? 0.26 : 0.17;
    const w = cm * (mm % 10 === 0 ? 0.05 : 0.026);
    g.fillRect(x0 + (mm * cm) / 10 - w / 2, y + h * (1 - long), w, h * long);
    if (mm % 10 === 0 && (mm % 50 === 0 || cm > h * 0.4)) g.fillText(String(mm / 10), x0 + (mm * cm) / 10, y + h * 0.2);
  }
}

/** 그림자 끝에 세우는 투명한 각도기 */
function makeProtractor() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size / 2 + 24;
  const g = c.getContext("2d");
  drawProtractor(g, size / 2, size / 2, size / 2 - 4);
  g.fillStyle = "#e02a1f";
  g.beginPath();
  g.arc(size / 2, size / 2, 20, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  const tall = (1.3 * c.height) / size;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.3, tall).translate(0, 0.65 - tall / 2, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
}

/** 왼쪽 밑변을 0도로 하는 각도기를 그린다. */
export function drawProtractor(g, cx, cy, r) {
  g.beginPath();
  g.arc(cx, cy, r, Math.PI, 0);
  g.closePath();
  g.fillStyle = "rgba(214,232,255,.62)";
  g.fill();
  g.lineWidth = r * 0.012;
  g.strokeStyle = "#2f5fb0";
  g.stroke();
  g.fillStyle = "#14264f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let d = 0; d <= 180; d++) {
    const a = Math.PI + rad(d);
    const long = d % 10 === 0 ? 0.13 : d % 5 === 0 ? 0.09 : 0.055;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.985, cy + Math.sin(a) * r * 0.985);
    g.lineTo(cx + Math.cos(a) * r * (0.985 - long), cy + Math.sin(a) * r * (0.985 - long));
    g.lineWidth = r * (d % 10 === 0 ? 0.009 : 0.005);
    g.strokeStyle = "#14264f";
    g.stroke();
    if (d % 10 === 0 && d > 0 && d < 180) {
      g.font = `700 ${r * 0.075}px 'IBM Plex Sans KR', sans-serif`;
      g.fillText(String(d), cx + Math.cos(a) * r * 0.79, cy + Math.sin(a) * r * 0.79);
    }
  }
}
