/**
 * 빛줄기를 모눈에 비추는 장면. 각도에 따라 빛이 닿는 넓이와 한 칸의 밝기가 달라진다.
 * 같은 일을 손전등과 모눈판, 태양과 지구의 두 가지 모습으로 보여 준다.
 */
import * as THREE from "three";
import { Stage, Tube } from "./stage.js";
import { Globe } from "./globe.js";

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
    this.bench = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 8),
      new THREE.ShaderMaterial({
        uniforms: { axis: this.axis, share: this.share, radius: { value: BEAM } },
        vertexShader: `varying vec3 vP; void main() { vP = position.xzy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 axis; uniform float share, radius; varying vec3 vP;
          void main() {
            vec3 p = vec3(vP.x, 0.0, vP.z);
            float d = length(p - axis * dot(p, axis));
            float lit = 1.0 - smoothstep(radius - 0.03, radius + 0.03, d);
            vec2 cell = abs(fract(vP.xz / 0.5 + 0.5) - 0.5) * 0.5;
            float line = 1.0 - smoothstep(0.010, 0.022, min(cell.x, cell.y));
            float glow = share * share; // 화면에서 보이는 밝기가 빛의 양에 비례하게 한다
            vec3 c = mix(vec3(0.075, 0.10, 0.19), vec3(1.0, 0.83, 0.42) * (0.03 + 1.02 * glow), lit);
            c = mix(c, lit > 0.5 ? c * 0.55 : vec3(0.2, 0.27, 0.45), line);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    board.rotation.x = -Math.PI / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.3, 8.4), new THREE.MeshStandardMaterial({ color: 0x40507e, roughness: 0.6 }));
    frame.position.y = -0.17;
    this.bench.add(board, frame);
    this.scene.add(this.bench);
    this.scene.background = new THREE.Color(0x0a1330);
    this.#addTorch();
    this.arc = new Tube(this.scene, 0xffffff, 0.035);
    this.base = new Tube(this.scene, 0xffffff, 0.022, 0.8);
    this.middle = new Tube(this.scene, 0xffffff, 0.018, 0.75);
    this.angle = this.addLabel(layer, "", "label-angle", () => this.anglePoint);
    this.addLabel(layer, "우리나라", "", () => this.homePoint);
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
      new THREE.CylinderGeometry(BEAM, BEAM, AWAY + 4.5, 48, 1, true).translate(0, (AWAY + 4.5) / 2 - 4.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xffdf94, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)] }),
    );
    this.renderer.localClippingEnabled = true;
    this.torch.add(lens, glow);
    this.bench.add(this.torch);
  }

  /** 참이면 태양과 지구, 거짓이면 손전등과 모눈판으로 보여 준다. 이어서 setState를 부른다. */
  setWorld(globe) {
    if (globe === Boolean(this.world)) return;
    this.world = globe;
    if (globe && !this.globe) {
      // 지구 사진은 처음 볼 때 내려받는다
      this.globe = new Globe(this.quality, this.renderer.capabilities.getMaxAnisotropy(), () => (this.dirty = true));
      this.scene.add(this.globe.group);
    }
    this.globe.group.visible = globe;
    this.bench.visible = !globe;
    // 멀리서 보므로 선을 굵게 한다
    [this.arc.radius, this.base.radius, this.middle.radius] = globe ? [0.06, 0.04, 0.034] : [0.035, 0.022, 0.018];
    this.scene.background.set(globe ? 0x050b1c : 0x0a1330);
    Object.assign(this.view.orbit, globe ? { max: 90, floor: -Infinity } : { max: 42, floor: 0.5 });
    this.resetView();
  }

  setState({ alt }) {
    const a = rad(alt);
    let at = new THREE.Vector3(0, 0.02, 0);
    let up = new THREE.Vector3(0, 1, 0);
    let level = new THREE.Vector3(-1, 0, 0);
    if (this.world) ({ at, up, level } = this.globe.setNoon(alt));
    else {
      this.axis.value.set(-Math.cos(a), Math.sin(a), 0);
      this.share.value = Math.sin(a);
      this.torch.rotation.z = Math.PI / 2 - a;
    }
    // 땅에서 각도만큼 올라간 쪽으로 r만큼 떨어진 곳
    const toward = (angle, r) => at.clone().addScaledVector(level, Math.cos(angle) * r).addScaledVector(up, Math.sin(angle) * r);
    const k = this.world ? 0.95 : 1;
    this.middle.set([at, toward(a, AWAY * k)]);
    this.base.set([at, toward(0, Math.max(2.4, this.world ? 0 : BEAM / Math.sin(a)) * k)]);
    this.arc.set(Array.from({ length: 21 }, (_, i) => toward((a * i) / 20, 1.9 * k)));
    this.anglePoint = toward(a / 2, this.world ? 4.6 : 2.6);
    this.homePoint = this.world ? toward(Math.PI * 0.7, 2.1) : null;
    this.angle.el.textContent = `${this.world ? "태양 고도 " : ""}${alt.toFixed(1)}°`;
    this.dirty = true;
  }

  fit(aspect) {
    const t = Math.tan(rad(this.camera.fov) / 2);
    const [high, wide] = this.world ? [5.4, 15] : [5.6, 7.4];
    const dist = Math.max(high / t, wide / (t * aspect));
    const target = this.world ? new THREE.Vector3(-11.6, 0.15, 0) : new THREE.Vector3(-0.9, 2.7, 0);
    const from = this.world ? new THREE.Vector3(-0.55, 0.28, 1) : new THREE.Vector3(0.12, 0.62, 1);
    this.view.around(from.normalize().multiplyScalar(dist).add(target), target);
  }
}
