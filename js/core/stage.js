/** 3D 장면 하나를 맡는 바탕. 화면 크기, 화질, 이름표, 다시 그리기를 처리한다. */
import * as THREE from "three";
import { Viewpoint } from "./viewpoint.js";

export class Stage {
  /** orbit에 { min, max, floor }를 주면 끌어서 돌리고 당겨 볼 수 있다 */
  constructor(canvas, quality, { fov = 35, orbit = null, exposure = 1 } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // 꽃잎이나 비만 움직일 때는 그림자를 다시 그리지 않는다
    this.pixelRatio = quality.pixelRatio;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 600);
    this.labels = [];
    this.dirty = true;
    this.animated = false;
    if (orbit) this.view = new Viewpoint(this.camera, canvas, () => (this.dirty = true), orbit);
  }

  /** 화면 위에 글자를 얹는다. at은 위치를, 숨길 때는 null을 돌려준다. */
  addLabel(layer, text, cls, at) {
    const el = document.createElement("span");
    el.className = `label ${cls}`;
    el.textContent = text;
    layer.append(el);
    const label = { el, at };
    this.labels.push(label);
    return label;
  }

  /** 카메라를 화면 비율에 맞춘다. 장면마다 고쳐 쓴다. */
  fit() {}

  /** 처음 시점으로 되돌린다. */
  resetView() {
    this.fit(this.width / this.height);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (!this.view?.moved) this.fit(w / h);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  lowerResolution() {
    if (this.pixelRatio <= 0.75 || !this.width) return;
    this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.8);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.dirty = true;
  }

  render() {
    if (!this.width || !(this.dirty || this.animated)) return;
    this.renderer.shadowMap.needsUpdate = this.dirty;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    for (const { el, at } of this.labels) {
      const p = at()?.clone().project(this.camera);
      const show = Boolean(p) && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      el.hidden = !show;
      if (show) el.style.transform = `translate(-50%, -50%) translate(${((p.x + 1) / 2) * this.width}px, ${((1 - p.y) / 2) * this.height}px)`;
    }
  }
}

/** 선을 굵기가 있는 관으로 그린다. 점을 바꾸려면 set을 부른다. */
export class Tube {
  constructor(scene, color, radius, opacity = 1) {
    this.radius = radius;
    this.mesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false, fog: false }),
    );
    scene.add(this.mesh);
  }
  set(points) {
    this.mesh.geometry.dispose();
    this.mesh.visible = Boolean(points) && points.length > 1;
    if (!this.mesh.visible) return;
    const straight = points.length === 2;
    const curve = straight ? new THREE.LineCurve3(...points) : new THREE.CatmullRomCurve3(points);
    this.mesh.geometry = new THREE.TubeGeometry(curve, straight ? 1 : points.length * 2, this.radius, 8);
  }
}
