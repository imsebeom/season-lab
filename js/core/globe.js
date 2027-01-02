/**
 * 햇빛에 감싸인 지구. 태양은 늘 왼쪽에 있고 우리나라는 한낮이다. 지구의 중심이 원점이다.
 * 자전축은 23.5도 기울어 있고 공전 위치에 따라 기운 쪽이 달라진다.
 */
import * as THREE from "three";
import { Earth } from "./earth.js";
import { makeSun } from "./nature.js";
import { LATITUDE, TILT } from "./astro.js";

const rad = THREE.MathUtils.degToRad;
const R = 2.6;
const TO_SUN = new THREE.Vector3(-1, 0, 0);

export class Globe {
  constructor(quality, anisotropy, onLoad) {
    this.group = new THREE.Group();
    const manager = new THREE.LoadingManager(onLoad, onLoad);
    this.earth = new Earth({ radius: R, quality, loader: new THREE.TextureLoader(manager), anisotropy });
    this.earth.site.visible = false; // 막대 대신 점을 놓는다
    this.frame = new THREE.Group();
    this.frame.add(this.earth.root);
    const sun = makeSun(3.6);
    sun.geometry = new THREE.SphereGeometry(3.6, 96, 64); // 크게 보이므로 테두리를 매끈하게 한다
    sun.position.x = -22;
    sun.children[0].scale.setScalar(17);
    this.home = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshBasicMaterial({ color: 0xe4572e, toneMapped: false }));
    this.group.add(this.frame, sun, this.home, makeWrap());
  }

  /** 남중 고도가 alt인 날의 한낮. 우리나라의 자리(at), 하늘 쪽(up), 땅에서 태양 쪽(level)을 돌려준다. */
  setNoon(alt) {
    const s = Math.sin(rad(alt - 90 + LATITUDE)) / Math.sin(rad(TILT));
    const a = Math.asin(THREE.MathUtils.clamp(s, -1, 1)); // 공전 위치. 겨울 -90도, 봄 0도, 여름 90도
    const { earth } = this;
    earth.update({ orbitDeg: THREE.MathUtils.radToDeg(a), hour: 12, tiltDeg: TILT, position: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)) });
    // 태양이 늘 왼쪽에 오게 장면을 통째로 돌린다
    earth.root.position.set(0, 0, 0);
    earth.center.set(0, 0, 0);
    earth.sunDir.copy(TO_SUN);
    this.frame.rotation.y = Math.PI / 2 - a;
    this.frame.updateMatrixWorld(true);

    const at = earth.site.getWorldPosition(new THREE.Vector3());
    const up = at.clone().normalize();
    const level = TO_SUN.clone().addScaledVector(up, -up.dot(TO_SUN)).normalize();
    this.home.position.copy(at);
    return { at, up, level };
  }
}

/** 태양을 향한 반쪽을 감싸는 은은한 빛. 지구 뒤쪽 면만 그려 땅의 밝기를 바꾸지 않는다. */
function makeWrap() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.8, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 vP;
        void main() {
          vec3 view = normalize(vP - cameraPosition);
          vec3 near = cameraPosition - view * dot(cameraPosition, view); // 시선이 지구 중심에 가장 가까이 지나는 곳
          float gap = clamp((length(near) / ${R.toFixed(1)} - 1.0) / 0.75, 0.0, 1.0);
          float day = smoothstep(-0.55, 0.6, -normalize(near).x);
          gl_FragColor = vec4(vec3(1.0, 0.78, 0.40) * pow(1.0 - gap, 2.0) * day * 1.1, 1.0);
        }`,
    }),
  );
}
