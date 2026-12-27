/** 장면을 끌어서 돌리고 당겨 보는 조작. 모든 차시가 같은 방식으로 쓴다. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class Viewpoint {
  /** min, max는 보는 곳까지의 거리, floor는 카메라가 내려갈 수 있는 가장 낮은 높이 */
  constructor(camera, canvas, onChange, { min = 1, max = 100, floor = -Infinity } = {}) {
    this.camera = camera;
    this.onChange = onChange;
    this.moved = false; // 사용자가 시점을 바꿨으면 화면 크기가 달라져도 그대로 둔다
    this.looking = false;
    this.orbit = { min, max, floor };
    this.controls = new OrbitControls(camera, canvas);
    this.controls.enablePan = false;
    this.controls.addEventListener("start", () => (this.moved = true));
    this.controls.addEventListener("change", () => this.#settle());
    canvas.addEventListener("wheel", () => (this.moved = true), { passive: true });
    this.#limits();
  }

  #limits() {
    const c = this.controls;
    const { min, max } = this.orbit;
    c.minDistance = this.looking ? 0.32 : min;
    c.maxDistance = this.looking ? 1.15 : max;
    c.minPolarAngle = this.looking ? THREE.MathUtils.degToRad(55) : 0;
    c.maxPolarAngle = this.looking ? THREE.MathUtils.degToRad(174) : Math.PI;
    // 둘러볼 때는 손가락을 따라 하늘이 움직여야 하므로 반대로 돌린다
    c.rotateSpeed = this.looking ? -0.45 : 1;
  }

  #settle() {
    const { camera, controls } = this;
    if (this.looking) {
      camera.zoom = 1 / camera.position.distanceTo(controls.target);
      camera.updateProjectionMatrix();
    } else if (camera.position.y < this.orbit.floor) {
      camera.position.y = this.orbit.floor;
      camera.lookAt(controls.target);
    }
    this.onChange();
  }

  /** 정한 곳에서 target을 바라보고, 끌면 그 둘레를 돈다. */
  around(position, target) {
    this.#place(false, position, target);
  }

  /** 제자리에 서서 둘러본다. 당기면 시야가 좁아져 멀리 있는 것이 커진다. */
  look(position, direction) {
    this.#place(true, position, position.clone().add(direction.clone().normalize()));
  }

  #place(looking, position, target) {
    this.looking = looking;
    this.moved = false;
    this.camera.zoom = 1;
    this.#limits();
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.camera.lookAt(target);
    this.controls.update();
    this.camera.updateProjectionMatrix();
  }

  /** k가 1보다 작으면 가까이, 크면 멀리 */
  zoom(k) {
    const { camera, controls } = this;
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * k, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset);
    this.moved = true;
    controls.update();
    this.#settle();
  }
}
