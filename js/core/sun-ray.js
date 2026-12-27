/** 바닥의 한 곳에 닿는 햇빛과, 그 햇빛이 땅과 이루는 각(태양 고도)을 그린다. */
import * as THREE from "three";
import { Tube } from "./stage.js";
import { makeSunGlow } from "./horizon.js";

const rad = THREE.MathUtils.degToRad;

export class SunRay {
  /** sun을 주면 그 거리에 태양과 하루 동안의 길도 그린다. arc는 각도선의 반지름, width는 선의 굵기 */
  constructor(stage, layer, { sun = 0, arc = 1.6, width = 0.04 } = {}) {
    this.stage = stage;
    this.distance = sun;
    this.radius = arc;
    this.ray = new Tube(stage.scene, 0xffc21a, width);
    this.level = new Tube(stage.scene, 0xffffff, width * 0.6);
    this.arc = new Tube(stage.scene, 0xffffff, width * 1.1);
    this.path = new Tube(stage.scene, 0xffe08a, width * 0.6, 0.75);
    this.sun = makeSunGlow(4.6);
    this.sun.visible = false;
    stage.scene.add(this.sun);
    this.label = stage.addLabel(layer, "", "label-angle", () => this.point);
  }

  hide() {
    for (const t of [this.ray, this.level, this.arc, this.path]) t.set(null);
    this.sun.visible = false;
    this.point = null;
  }

  /** foot은 햇빛이 닿는 곳(없으면 태양과 길만 그린다), dir은 태양 쪽 방향, path는 하루 동안 태양이 있는 방향들, center는 그 길의 가운데 */
  show(foot, dir, path = [], center = foot) {
    const alt = THREE.MathUtils.radToDeg(Math.asin(dir.y));
    const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const at = (deg, r) => center.clone().addScaledVector(flat, Math.cos(rad(deg)) * r).add(new THREE.Vector3(0, Math.sin(rad(deg)) * r, 0));
    const sun = center.clone().addScaledVector(dir, this.distance);
    this.ray.set(foot && [foot, this.distance ? sun : foot.clone().addScaledVector(dir, 60)]);
    this.level.set(foot && [foot, at(0, this.radius * 1.7)]);
    this.arc.set(foot && Array.from({ length: 24 }, (_, i) => at((alt * i) / 23, this.radius)));
    this.label.el.textContent = `태양 고도 ${alt.toFixed(1)}°`;
    this.point = this.distance ? this.#beside(sun) : at(alt * 0.35, this.radius * 1.75);
    this.sun.visible = this.distance > 0;
    this.sun.position.copy(sun);
    this.path.set(this.distance ? path.map((d) => center.clone().addScaledVector(d, this.distance)) : null);
  }

  /** 태양이 낮으면 위에, 높으면 오른쪽에 적어 화면을 벗어나지 않게 한다. */
  #beside(sun) {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.stage.camera.quaternion);
    const k = THREE.MathUtils.smoothstep(sun.y, 4.6, 6.2);
    return sun.clone().addScaledVector(right, 3.4 * k).add(new THREE.Vector3(0, 1.15 * (1 - k), 0));
  }
}
