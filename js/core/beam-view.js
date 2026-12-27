/**
 * 빛줄기를 모눈에 비추는 장면. 각도에 따라 빛이 닿는 넓이와 한 칸의 밝기가 달라진다.
 * 같은 빛줄기를 손전등과 모눈판, 태양과 땅의 두 가지 모습으로 보여 준다.
 */
import * as THREE from "three";
import { Stage, Tube } from "./stage.js";
import { grassTexture, makeSun } from "./nature.js";

const rad = THREE.MathUtils.degToRad;
export const BEAM = 1.5; // 빛줄기의 반지름. 모눈 한 칸은 0.5
const AWAY = 6;

export class BeamView extends Stage {
  constructor(canvas, quality, layer) {
    super(canvas, quality, { fov: 30, orbit: { min: 6, max: 42, floor: 0.5 } });
    this.scene.add(new THREE.HemisphereLight(0xa9c2ff, 0x1a2142, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-3, 8, 9);
    this.scene.add(key);

    this.axis = { value: new THREE.Vector3(0, 1, 0) };
    this.share = { value: 1 };
    this.land = { value: 0 };
    const grass = grassTexture(1, () => (this.dirty = true));
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 8),
      new THREE.ShaderMaterial({
        uniforms: { land: this.land, grass: { value: grass }, axis: this.axis, share: this.share, radius: { value: BEAM } },
        vertexShader: `varying vec3 vP; void main() { vP = position.xzy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 axis; uniform float share, radius, land; uniform sampler2D grass; varying vec3 vP;
          void main() {
            vec3 p = vec3(vP.x, 0.0, vP.z);
            float d = length(p - axis * dot(p, axis));
            float lit = 1.0 - smoothstep(radius - 0.03, radius + 0.03, d);
            vec2 cell = abs(fract(vP.xz / 0.5 + 0.5) - 0.5) * 0.5;
            float line = 1.0 - smoothstep(0.010, 0.022, min(cell.x, cell.y));
            float glow = share * share; // 화면에서 보이는 밝기가 빛의 양에 비례하게 한다
            vec3 paper = mix(vec3(0.075, 0.10, 0.19), vec3(1.0, 0.83, 0.42) * (0.03 + 1.02 * glow), lit);
            vec3 soil = texture2D(grass, vP.xz * 0.22).rgb * vec3(1.05, 1.15, 0.8);
            soil = mix(soil * 0.32, soil * 0.36 + (soil * 1.5 + vec3(0.30, 0.24, 0.07)) * glow, lit);
            vec3 c = mix(paper, soil, land);
            c = mix(c, lit > 0.5 ? c * 0.55 : mix(vec3(0.2, 0.27, 0.45), c * 1.9, land), line);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    board.rotation.x = -Math.PI / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.3, 8.4), new THREE.MeshStandardMaterial({ color: 0x40507e, roughness: 0.6 }));
    frame.position.y = -0.17;
    this.frame = frame;
    this.scene.add(board, frame);
    this.#addTorch();
    this.#addSun();
    this.setWorld(false);
    this.arc = new Tube(this.scene, 0xffffff, 0.035);
    this.base = new Tube(this.scene, 0xffffff, 0.022, 0.8);
    this.middle = new Tube(this.scene, 0xffffff, 0.018, 0.75);
    this.angle = this.addLabel(layer, "", "label-angle", () => this.anglePoint);
  }

  #addTorch() {
    this.torch = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.35, metalness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x232a3d, roughness: 0.5, metalness: 0.4 });
    const add = (g, m, y) => {
      const o = new THREE.Mesh(g, m);
      o.position.y = y;
      this.torch.add(o);
    };
    add(new THREE.CylinderGeometry(BEAM * 0.72, BEAM * 1.06, 0.9, 48, 1, true), metal, AWAY + 0.45);
    add(new THREE.CylinderGeometry(BEAM * 1.08, BEAM * 1.08, 0.16, 48, 1, true), dark, AWAY + 0.02);
    add(new THREE.CylinderGeometry(BEAM * 0.62, BEAM * 0.72, 0.3, 48), dark, AWAY + 1.0);
    add(new THREE.CylinderGeometry(BEAM * 0.55, BEAM * 0.55, 2.1, 48), metal, AWAY + 2.15);
    add(new THREE.CylinderGeometry(BEAM * 0.58, BEAM * 0.58, 0.18, 48), dark, AWAY + 3.25);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(BEAM, 48), new THREE.MeshBasicMaterial({ color: 0xfff3cf, side: THREE.DoubleSide, toneMapped: false }));
    lens.rotation.x = Math.PI / 2;
    lens.position.y = AWAY + 0.05;
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(BEAM, BEAM, AWAY + 3, 48, 1, true).translate(0, (AWAY + 3) / 2 - 3, 0),
      new THREE.MeshBasicMaterial({ color: 0xffdf94, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)] }),
    );
    this.renderer.localClippingEnabled = true;
    this.lamp = new THREE.Group();
    this.lamp.add(...this.torch.children, lens);
    this.glow = glow;
    this.fade = fadeTexture();
    this.torch.add(this.lamp, glow);
    this.scene.add(this.torch);
  }

  /** 멀리 있는 태양에서 나란히 오는 햇빛 가운데 한 줄기 */
  #addSun() {
    this.sun = new THREE.Group();
    const ball = makeSun(1.25);
    ball.position.y = AWAY + 2.6;
    this.sun.add(ball);
    this.torch.add(this.sun);
  }

  /** land가 참이면 태양과 땅, 거짓이면 손전등과 모눈판으로 보여 준다. */
  setWorld(land) {
    this.world = land;
    this.land.value = land ? 1 : 0;
    this.sun.visible = land;
    this.lamp.visible = !land;
    this.scene.background = new THREE.Color(land ? 0x5f9fd4 : 0x0a1330);
    this.frame.material.color.set(land ? 0x7a5a3a : 0x40507e);
    this.glow.material.blending = land ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.glow.material.color.set(land ? 0xfff0b8 : 0xffdf94);
    this.glow.material.opacity = land ? 0.42 : 0.13;
    this.glow.material.alphaMap = land ? this.fade : null;
    this.glow.material.needsUpdate = true;
    if (this.width && !this.view.moved) this.resetView();
    this.dirty = true;
  }

  setState({ alt }) {
    const a = rad(alt);
    const dir = new THREE.Vector3(-Math.cos(a), Math.sin(a), 0);
    this.axis.value.copy(dir);
    this.share.value = Math.sin(a);
    this.torch.rotation.z = Math.PI / 2 - a;
    const near = BEAM / Math.sin(a);
    this.middle.set([new THREE.Vector3(0, 0.02, 0), dir.clone().multiplyScalar(AWAY)]);
    this.base.set([new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(-Math.max(2.4, near), 0.02, 0)]);
    this.arc.set(Array.from({ length: 21 }, (_, i) => new THREE.Vector3(-Math.cos((a * i) / 20), Math.sin((a * i) / 20), 0).multiplyScalar(1.9)));
    this.anglePoint = new THREE.Vector3(-Math.cos(a / 2), Math.sin(a / 2), 0).multiplyScalar(2.6);
    this.angle.el.textContent = `${this.world ? "태양 고도 " : ""}${alt.toFixed(1)}°`;
    this.dirty = true;
  }

  fit(aspect) {
    const v = rad(this.camera.fov) / 2;
    // 태양은 손전등보다 높이 있어 위쪽을 더 넓게 담는다
    const dist = Math.max((this.world ? 6.6 : 5.6) / Math.tan(v), 7.4 / (Math.tan(v) * aspect));
    const target = new THREE.Vector3(-0.9, this.world ? 3.7 : 2.7, 0);
    this.view.around(new THREE.Vector3(0.12, 0.62, 1).normalize().multiplyScalar(dist).add(target), target);
  }
}

/** 위로 갈수록 옅어지는 햇빛. 빛줄기의 굵기가 태양의 크기로 보이지 않게 한다. */
function fadeTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#000");
  grad.addColorStop(0.5, "#aaa");
  grad.addColorStop(1, "#fff");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  return new THREE.CanvasTexture(c);
}
