/**
 * 땅에서 본 장면. 왼쪽 칸은 측정판 뒤에 서서 태양 쪽 하늘을 바라본 모습이고, 태양을 따라
 * 천천히 고개를 돌린다. 오른쪽 칸은 측정판을 바로 위에서 내려다본 모습으로 북쪽이 오른쪽이다.
 * 좌표는 x 북쪽, y 위, z 동쪽이고 길이 1은 막대 높이(10cm)다.
 */
import * as THREE from "three";
import { sunDirection, altitude, declination, TILT } from "./astro.js";
import { Viewpoint } from "./viewpoint.js";
import { setSunlight, toWorld } from "./nature.js";
import { FAR, Horizon, skyShot } from "./horizon.js";

const SPLIT = 0.38; // 오른쪽 칸(측정판)이 차지하는 비율
const PLAN = 2.62; // 측정판 칸에 담는 반너비. 판의 반지름 2.16에 여백을 더했다
const rad = THREE.MathUtils.degToRad;

export class GroundView {
  /**
   * layer는 글자를 얹을 요소, orbit은 끌어서 돌릴 수 있는지를 뜻한다.
   * top은 화면에 담을 가장 높은 태양 고도다
   */
  constructor(canvas, quality, layer, { top = 80, orbit = false } = {}) {
    this.canvas = canvas;
    this.top = top;
    this.flat = new THREE.Vector3(-1, 0, 0); // 태양 쪽 수평 방향. 처음에는 남쪽
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pixelRatio = Math.max(quality.pixelRatio, Math.min(devicePixelRatio, 1.5));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(22, 1, 0.1, 300);
    this.plan = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
    this.plan.position.set(0, 10, 0);
    this.plan.up.set(0, 0, -1);
    this.plan.lookAt(0, 0, 0);
    this.camera.layers.enable(1); // 태양 길과 각도선은 옆모습에만 그린다
    this.renderer.autoClear = false;
    this.horizon = new Horizon(this.scene, { height: -0.09, layer: 1, onLoad: () => (this.dirty = true) });
    this.#addBoard();
    this.#addSun(quality);
    if (orbit) this.view = new Viewpoint(this.camera, canvas, () => (this.dirty = true), { min: 4, max: 40, floor: 0.25 });
    const label = (text, cls, at) => {
      const el = document.createElement("span");
      el.className = `label ${cls}`;
      el.textContent = text;
      layer.append(el);
      return { el, at };
    };
    this.angleLabel = label("", "label-angle", () => this.anglePoint);
    this.labels = [this.angleLabel, ...[["남", -1, 0], ["북", 1, 0], ["동", 0, 1], ["서", 0, -1]].map(([t, x, z]) => label(t, "label-way", () => new THREE.Vector3(x * FAR, -1.5, z * FAR)))];
    this.dirty = true;
  }

  #addBoard() {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.16, 0.09, 96), new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.7 }));
    base.position.y = -0.052;
    base.castShadow = base.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.05, 96), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.85 }));
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 24), new THREE.MeshStandardMaterial({ color: 0xe4572e, roughness: 0.45 }));
    stick.position.y = 0.5;
    stick.castShadow = true;
    this.scene.add(base, top, stick);
  }

  #addSun(quality) {
    this.light = new THREE.DirectionalLight(0xfff1d8, 3);
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(quality.shadow);
    Object.assign(this.light.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 24 });
    this.light.shadow.camera.updateProjectionMatrix();
    this.light.shadow.radius = 2.2;
    this.light.shadow.bias = -0.0006;
    this.ambient = new THREE.HemisphereLight(0xbfdcff, 0x6d7a52, 1.1);
    this.scene.add(this.light, this.light.target, this.ambient);

    const tube = (color, r, opacity) => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false }));
      m.userData.r = r;
      m.layers.set(1);
      this.scene.add(m);
      return m;
    };
    this.path = tube(0xffc21a, 0.42, 0.9);
    this.ray = tube(0xffd23e, 0.015, 0.95);
    this.angle = tube(0xffffff, 0.017, 1);
    this.base = tube(0x2b3a5c, 0.022, 0.9);
    this.refs = [90, 270].map((o) => {
      const m = tube(0xffffff, 0.2, 0.5);
      this.#shape(m, this.#pathPoints(o, TILT));
      return m;
    });
  }

  #shape(mesh, points) {
    mesh.geometry.dispose();
    if (!points || points.length < 2) {
      mesh.visible = false;
      return;
    }
    const curve = points.length === 2 ? new THREE.LineCurve3(...points) : new THREE.CatmullRomCurve3(points);
    mesh.geometry = new THREE.TubeGeometry(curve, points.length === 2 ? 1 : points.length * 2, mesh.userData.r, 8);
    mesh.visible = true;
  }

  #pathPoints(orbitDeg, tilt) {
    const pts = [];
    for (let h = 0; h <= 24; h += 0.25) {
      const s = sunDirection(orbitDeg, h, tilt);
      if (s.up > 0) pts.push(toWorld(s, FAR));
    }
    return pts;
  }

  /** south면 태양을 따라 돌지 않고 남쪽 하늘을 바라본다. 태양이 왼쪽(동)에서 오른쪽(서)으로 지나간다. */
  setState({ orbitDeg, hour, tiltDeg, south = false }) {
    const s = sunDirection(orbitDeg, hour, tiltDeg);
    const alt = altitude(orbitDeg, hour, tiltDeg);
    const dir = toWorld(s);

    const key = `${declination(orbitDeg, tiltDeg).toFixed(2)}`;
    if (key !== this.pathKey) {
      this.pathKey = key;
      this.#shape(this.path, this.#pathPoints(orbitDeg, tiltDeg));
    }
    for (const r of this.refs) r.visible = tiltDeg > 0;

    // 자전축이 기울어져 있을 때만 계절이 있으므로 풀빛도 그때만 바뀐다
    const day = this.horizon.setSun(dir, alt, tiltDeg > 0 ? orbitDeg : 0);
    this.south = south;
    if (south) this.flat.set(-1, 0, 0);
    else if (Math.hypot(dir.x, dir.z) > 0.01) this.flat.set(dir.x, 0, dir.z).normalize();
    if (this.size && !this.view?.moved) this.fit();
    setSunlight(this.light, dir, alt, 12);
    this.ambient.intensity = 0.12 + day * 1.5;

    // 햇빛이 막대 끝을 스쳐 그림자 끝에 닿는 선과, 그 선이 땅과 이루는 각
    this.anglePoint = null;
    if (alt > 8) {
      const length = 1 / Math.tan(rad(alt));
      const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
      const end = flat.clone().multiplyScalar(-length).setY(0.015);
      this.#shape(this.ray, [end, dir.clone().multiplyScalar(FAR)]);
      this.#shape(this.base, [end, end.clone().addScaledVector(flat, length)]);
      const arc = [];
      const r = 0.62;
      for (let i = 0; i <= 24; i++) {
        const a = rad((alt * i) / 24);
        arc.push(end.clone().addScaledVector(flat, Math.cos(a) * r).add(new THREE.Vector3(0, Math.sin(a) * r, 0)));
      }
      this.#shape(this.angle, arc);
      // 숫자는 그림자 끝 바로 위에 둔다. 안쪽에 두면 막대와 각도선을 가린다
      this.angleLabel.el.textContent = `${alt.toFixed(1)}°`;
      this.anglePoint = south ? new THREE.Vector3(0, 0.45, 1.5) : end.clone().addScaledVector(flat, -0.1).setY(0.7);
    } else {
      this.ray.visible = this.base.visible = this.angle.visible = false;
    }
    this.dirty = true;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    const plan = Math.min(h, Math.round(w * SPLIT));
    this.size = { w, h, plan, side: w - plan };
    this.canvas.parentElement.style.setProperty("--plan", `${plan}px`);
    this.camera.aspect = (w - plan) / h;
    if (!this.view?.moved) this.fit();
    this.camera.updateProjectionMatrix();
    const halfH = (PLAN * h) / plan;
    Object.assign(this.plan, { left: -PLAN, right: PLAN, top: halfH, bottom: -halfH });
    this.plan.updateProjectionMatrix();
    this.dirty = true;
  }

  fit() {
    const { position, target, fov } = skyShot({ aspect: this.camera.aspect, flat: this.flat, top: this.top, side: this.south ? 0 : 1 });
    this.camera.fov = fov;
    if (this.view) return this.view.around(position, target);
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
  }

  resetView() {
    this.fit();
    this.dirty = true;
  }

  render() {
    if (!this.dirty || !this.size) return;
    this.dirty = false;
    this.renderer.shadowMap.autoUpdate = false; // 두 칸이 그림자를 함께 쓴다
    this.renderer.shadowMap.needsUpdate = true;
    const { h, plan, side } = this.size;
    const draw = (camera, x, width, color) => {
      this.renderer.setClearColor(color);
      this.renderer.setViewport(x, 0, width, h);
      this.renderer.setScissor(x, 0, width, h);
      this.renderer.setScissorTest(true);
      this.renderer.clear();
      this.renderer.render(this.scene, camera);
    };
    draw(this.camera, 0, side, 0x9cc4e4);
    draw(this.plan, side, plan, 0x2b3f70);
    for (const { el, at } of this.labels) {
      const p = at()?.clone().project(this.camera);
      el.hidden = !p || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      if (!el.hidden) el.style.transform = `translate(-50%, -50%) translate(${THREE.MathUtils.clamp(((p.x + 1) / 2) * side, 32, side - 32)}px, ${((1 - p.y) / 2) * h}px)`;
    }
  }
}

/** 5cm마다 원과 숫자를 그린 측정판. 막대는 10cm다. */
export function boardTexture() {
  const size = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const mid = size / 2;
  const unit = mid / 2.05; // 막대 높이 1에 해당하는 픽셀
  g.fillStyle = "#f7f5ee";
  g.fillRect(0, 0, size, size);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let cm = 1; cm <= 20; cm++) {
    g.beginPath();
    g.arc(mid, mid, (cm / 10) * unit, 0, Math.PI * 2);
    g.strokeStyle = cm % 5 ? "rgba(40,70,120,.16)" : "rgba(40,70,120,.75)";
    g.lineWidth = cm % 5 ? 2 : 5;
    g.stroke();
  }
  g.strokeStyle = "rgba(40,70,120,.45)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(mid, 0);
  g.lineTo(mid, size);
  g.moveTo(0, mid);
  g.lineTo(size, mid);
  g.stroke();
  g.fillStyle = "#1f3b73";
  g.font = "700 120px 'IBM Plex Sans KR', sans-serif";
  for (const cm of [5, 10, 15, 20]) {
    // 북쪽(+x)으로 뻗는 그림자를 가리지 않게 동쪽으로 비켜 적는다
    g.fillText(String(cm), mid + (cm / 10) * unit - 66, mid + 0.3 * unit);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
