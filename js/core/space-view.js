/** 우주에서 본 장면. 태양 둘레를 도는 지구와 네 자리를 보여 준다. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Earth, makeAxis } from "./earth.js";
import { SEASONS as PLACES } from "./seasons.js";

const ORBIT = 23;
const EARTH = 1.2;
const SUN = 4.2; // 실제로는 109배다. 한 화면에 담을 수 있는 만큼만 크기 차이를 둔다
const rad = THREE.MathUtils.degToRad;

/** 봄 앞쪽(+z), 여름 오른쪽(+x). 북극 위에서 볼 때 반시계로 돈다. */
export function orbitPosition(orbitDeg, target = new THREE.Vector3()) {
  return target.set(Math.sin(rad(orbitDeg)) * ORBIT, 0, Math.cos(rad(orbitDeg)) * ORBIT);
}

export class SpaceView {
  constructor(canvas, labelLayer, quality) {
    this.canvas = canvas;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.pixelRatio = Math.min(devicePixelRatio, quality.pixelRatio);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050b1c);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 600);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = EARTH * 2.2;
    this.controls.maxDistance = ORBIT * 8;
    const touch = () => {
      this.flight = null;
      this.moved = true; // 화면 크기가 달라져도 사용자가 맞춘 시점을 지킨다
    };
    this.controls.addEventListener("start", touch);
    canvas.addEventListener("wheel", touch, { passive: true });

    this.mode = "orbit";
    this.flight = null;
    this.earthPos = orbitPosition(0);
    this.time = { value: 0 };

    this.#addStars();
    this.#addSun();
    this.#addOrbit();
    this.earth = new Earth({
      radius: EARTH,
      quality,
      loader: new THREE.TextureLoader(),
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
    });
    this.scene.add(this.earth.root);
    this.#addRays();
    this.#addLabels(labelLayer);
  }

  #addStars() {
    const count = 5200;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(260);
      if (i % 3 === 0) v.applyAxisAngle(new THREE.Vector3(1, 0, 0), 0).setY(v.y * 0.18).normalize().multiplyScalar(260);
      v.toArray(pos, i * 3);
      const bright = 0.38 + Math.pow(Math.random(), 4) * 0.62;
      c.setHSL(Math.random() < 0.7 ? 0.6 : 0.09, 0.45, 0.8).multiplyScalar(bright);
      c.toArray(col, i * 3);
      size[i] = 1.2 + bright * 2.8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ratio: { value: this.pixelRatio } },
      vertexShader: `attribute float size; attribute vec3 color; uniform float ratio; varying vec3 vColor;
        void main() { vColor = color; gl_PointSize = size * ratio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vColor;
        void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vColor, smoothstep(0.5, 0.1, d)); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(g, m));
  }

  #addSun() {
    const surface = new THREE.Mesh(
      new THREE.SphereGeometry(SUN, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: { time: this.time },
        vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
          void main() { vP = normalize(position); vN = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform float time; varying vec3 vP; varying vec3 vN; varying vec3 vV;
          float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
          void main() {
            float n = noise(vP * 7.0 + time * 0.05) * 0.55 + noise(vP * 17.0 - time * 0.07) * 0.3 + noise(vP * 41.0) * 0.15;
            float edge = max(dot(vN, vV), 0.0);
            vec3 c = mix(vec3(1.0, 0.36, 0.02), vec3(1.0, 0.86, 0.36), smoothstep(0.25, 0.75, n));
            c = mix(vec3(1.0, 0.42, 0.04), c, pow(edge, 0.45)) * (0.75 + 0.5 * edge);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    const glow = (size, stops, opacity) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: radialTexture(stops), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      );
      s.scale.setScalar(size);
      return s;
    };
    this.scene.add(surface);
    this.scene.add(glow(SUN * 5.2, [[0, "#ffd27a"], [0.36, "#ff9d2e"], [0.6, "rgba(255,120,20,.25)"], [1, "rgba(255,90,0,0)"]], 0.75));
    this.scene.add(glow(SUN * 9, [[0, "rgba(255,190,90,.55)"], [0.3, "rgba(255,150,50,.16)"], [1, "rgba(255,120,0,0)"]], 0.6));
  }

  #addOrbit() {
    const track = new THREE.Mesh(
      new THREE.RingGeometry(ORBIT - 0.06, ORBIT + 0.06, 256),
      new THREE.MeshBasicMaterial({ color: 0x7f9cd0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    track.rotation.x = -Math.PI / 2;
    this.track = track;
    this.arrows = new THREE.Group();
    this.scene.add(track, this.arrows);
    // 공전 방향 화살표
    for (let k = 0; k < 4; k++) {
      const a = 45 + k * 90;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.05, 16), new THREE.MeshBasicMaterial({ color: 0x9db8e8 }));
      orbitPosition(a, arrow.position);
      const next = orbitPosition(a + 1).sub(arrow.position).normalize();
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), next);
      this.arrows.add(arrow);
    }
    // 네 자리의 흐린 지구. 자전축이 늘 같은 쪽으로 기울어 있음을 한눈에 비교하게 한다
    this.ghosts = PLACES.map((p) => {
      const g = new THREE.Group();
      orbitPosition(p.orbit, g.position);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(EARTH * 0.8, 40, 28),
        new THREE.MeshBasicMaterial({ color: 0x6f96df, transparent: true, opacity: 0.32, depthWrite: false }),
      );
      const axis = makeAxis(EARTH * 0.8, { opacity: 0.9 });
      thicken(axis, 2);
      g.add(ball, axis);
      g.userData = { axis, orbit: p.orbit };
      this.scene.add(g);
      return g;
    });
  }

  /** 나란히 들어오는 햇빛 */
  #addRays() {
    this.rays = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.75, depthWrite: false });
    for (const k of [-0.65, -0.325, 0, 0.325, 0.65]) {
      const y = k * EARTH;
      const line = new THREE.Mesh(new THREE.CylinderGeometry(EARTH * 0.011, EARTH * 0.011, EARTH * 1.3, 6), mat);
      line.rotation.x = Math.PI / 2;
      line.position.set(0, y, EARTH * 2.26);
      const head = new THREE.Mesh(new THREE.ConeGeometry(EARTH * 0.045, EARTH * 0.14, 12), mat);
      head.rotation.x = -Math.PI / 2;
      head.position.set(0, y, EARTH * 1.57);
      this.rays.add(line, head);
    }
    this.scene.add(this.rays);
  }

  #addLabels(layer) {
    const add = (text, cls) => {
      const el = document.createElement("span");
      el.className = `label ${cls}`;
      el.textContent = text;
      layer.append(el);
      return el;
    };
    this.labels = [
      { el: add("태양", "label-sun"), at: () => new THREE.Vector3(), drop: SUN + 1.5 },
      { el: add("북극", "label-north"), at: () => this.earth.northTip(), drop: -EARTH * 0.16, earthOnly: true },
      ...PLACES.map((p) => ({
        el: add(`${p.name} 자리`, `label-${p.id}`),
        at: () => orbitPosition(p.orbit),
        drop: EARTH + 1.7,
        orbitOnly: true,
      })),
    ];
  }

  setState({ orbitDeg, hour, tiltDeg }) {
    const before = this.earthPos.clone();
    orbitPosition(orbitDeg, this.earthPos);
    this.orbitDeg = orbitDeg;
    this.earth.update({ orbitDeg, hour, tiltDeg, position: this.earthPos });
    this.rays.position.copy(this.earthPos);
    this.rays.lookAt(0, 0, 0);
    for (const g of this.ghosts) g.rotation.z = rad(tiltDeg);
    this.#showGhosts();
    if (this.mode === "earth" && !this.flight) {
      const delta = this.earthPos.clone().sub(before);
      this.camera.position.add(delta);
      this.controls.target.add(delta);
    }
  }

  #showGhosts() {
    this.arrows.visible = this.mode !== "earth";
    // 멀리서 볼 때는 자전축을 굵게 그려 기울어진 방향이 보이게 한다
    thicken(this.earth.axis, this.mode === "earth" ? 1 : 2);
    this.track.material.opacity = this.mode === "earth" ? 0.2 : 0.55;
    for (const g of this.ghosts) {
      const gap = Math.abs(((g.userData.orbit - this.orbitDeg + 540) % 360) - 180);
      g.visible = gap > 14 && this.mode !== "earth";
    }
  }

  /** 화면 비율에 맞춰 각 시점의 카메라 자리를 구한다. */
  #pose(mode) {
    const v = rad(this.camera.fov) / 2;
    const h = Math.atan(Math.tan(v) * this.camera.aspect);
    if (mode === "earth") {
      const dist = (EARTH * 2.15) / Math.tan(Math.min(v, h));
      // 늘 같은 쪽에서 보아 자전축의 방향을 비교하게 하되, 낮인 쪽이 더 보이게 조금 돌아 선다.
      // 봄 자리는 앞에서 보면 밤인 쪽만 보여 크게 비켜 선다
      const a = rad(this.orbitDeg);
      const turn = rad(62) * Math.pow(Math.max(0, Math.cos(a)), 2) - rad(30) * Math.sin(a);
      const dir = new THREE.Vector3(Math.sin(turn), 0.16, Math.cos(turn)).normalize();
      return { target: this.earthPos.clone(), position: this.earthPos.clone().addScaledVector(dir, dist) };
    }
    const lift = mode === "top" ? rad(88) : rad(30);
    const halfW = ORBIT + EARTH + 0.6;
    const halfH = halfW * Math.sin(lift) + EARTH * 2.6 * Math.cos(lift) + (mode === "top" ? 2.4 : 0); // 앞쪽 자리의 이름표까지 들어오게
    const near = halfW * Math.cos(lift) * 0.62;
    const dist = Math.max(halfW / Math.tan(h), halfH / Math.tan(v)) + near;
    return {
      target: new THREE.Vector3(0, mode === "top" ? 0 : -ORBIT * 0.12, 0),
      position: new THREE.Vector3(0, Math.sin(lift) * dist, Math.cos(lift) * dist),
    };
  }

  resetView() {
    this.setMode(this.mode);
  }

  zoomBy(k) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * k, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(offset);
    this.flight = null;
    this.moved = true;
  }

  setMode(mode, animate = true) {
    this.mode = mode;
    this.moved = false;
    if (this.orbitDeg !== undefined) this.#showGhosts();
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const p = this.#pose(mode);
      this.camera.position.copy(p.position);
      this.controls.target.copy(p.target);
      this.flight = null;
      return;
    }
    this.flight = { t: 0, from: this.camera.position.clone(), look: this.controls.target.clone() };
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.moved) this.setMode(this.mode, false);
  }

  lowerResolution() {
    if (this.pixelRatio <= 0.75) return;
    this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.8);
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
  }

  render(dt) {
    this.time.value += dt;
    if (this.flight) {
      this.flight.t = Math.min(1, this.flight.t + dt / 1.1);
      const k = 1 - Math.pow(1 - this.flight.t, 3);
      const to = this.#pose(this.mode);
      this.camera.position.lerpVectors(this.flight.from, to.position, k);
      this.controls.target.lerpVectors(this.flight.look, to.target, k);
      if (this.flight.t === 1) this.flight = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.#placeLabels();
  }

  #placeLabels() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(this.camera.quaternion);
    for (const l of this.labels) {
      const p = l.at().addScaledVector(down, l.drop).project(this.camera);
      const show = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && !((l.orbitOnly && this.mode === "earth") || (l.earthOnly && this.mode !== "earth"));
      l.el.hidden = !show;
      if (show) l.el.style.transform = `translate(-50%, -50%) translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px)`;
    }
  }
}

/** 자전축의 길이는 그대로 두고 막대와 화살촉만 굵게 한다. */
function thicken(axis, k) {
  const [rod, tip] = axis.children;
  rod.scale.set(k, 1, k);
  tip.scale.setScalar(k);
}

function radialTexture(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
