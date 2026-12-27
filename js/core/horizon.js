/**
 * 막대를 세운 자리에서 바라보는 바깥 풍경. 들판, 나무, 산줄기, 하늘이 차례로 멀어지고
 * 태양은 산 너머 아주 먼 하늘에 있다. 좌표는 x 북쪽, y 위, z 동쪽이다.
 */
import * as THREE from "three";
import { GRASS, SkyDome, makeField, makeHill, seeded, seasonColor } from "./nature.js";

export const FAR = 100; // 태양과 태양의 길을 그리는 거리. 산줄기보다 멀다
/** 하늘에 붙이는 눈부신 태양 */
export function makeSunGlow(size) {
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture(), transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  sun.scale.setScalar(size);
  return sun;
}

const UP = new THREE.Vector3(0, 1, 0);
const rad = THREE.MathUtils.degToRad;

export class Horizon {
  /** height는 땅의 높이, layer는 풍경을 그릴 층, relief는 산과 나무를 키우는 배율 */
  constructor(scene, { height = 0, layer = 0, relief = 1, onLoad }) {
    this.sky = new SkyDome(150);
    this.field = makeField(90, 26, onLoad);
    this.hills = [makeHill(82, 5.2, 0x9dbbd2, 1.2), makeHill(66, 2.7, 0x7fa39a, 4.1)];
    this.trees = makeTrees(relief);
    this.sun = makeSunGlow(52);
    for (const m of [this.field, this.trees, ...this.hills]) m.position.y = height;
    for (const m of this.hills) m.scale.y = relief;
    for (const m of [this.sky.mesh, this.field, ...this.hills, this.trees, this.sun]) {
      m.layers.set(layer);
      scene.add(m);
    }
    scene.fog = this.fog = new THREE.Fog(0xffffff, 22, 105); // 멀수록 뿌옇게 보여 거리가 느껴진다
  }

  /** 하늘, 태양, 먼 풍경의 빛을 맞추고 밝기(0 밤 ~ 1 낮)를 돌려준다. */
  setSun(dir, alt, orbitDeg = 0) {
    const day = this.sky.setSun(dir, alt);
    this.sun.position.copy(dir).multiplyScalar(FAR);
    this.sun.visible = alt > -4;
    this.sun.material.color.setRGB(1, 0.72 + 0.28 * day, 0.45 + 0.55 * day);
    this.fog.color.setRGB(0.6, 0.76, 0.88).multiplyScalar(0.03 + 0.97 * day);
    for (const m of this.hills) m.material.color.copy(m.userData.color).multiplyScalar(0.06 + 0.94 * day);
    seasonColor(GRASS, orbitDeg, this.field.material.color);
    return day;
  }

  /** 비 오는 날은 해가 보이지 않고 하늘과 먼 풍경이 잿빛이다. */
  setCloudy(on) {
    this.sky.uniforms.cloud.value = on ? 1.6 : 0.55;
    this.sky.uniforms.gray.value = on ? 1 : 0;
    if (!on) return;
    this.sun.visible = false;
    this.fog.color.lerp(new THREE.Color(0.5, 0.54, 0.6), 0.8);
    for (const m of this.hills) m.material.color.multiplyScalar(0.72);
  }
}

/**
 * 측정판 뒤에 서서 태양 쪽 하늘을 바라보는 시점. 태양과 측정판을 화면의 양쪽으로 벌려
 * 막대, 그림자, 햇빛이 만드는 각이 옆에서 보이게 한다.
 * flat은 태양 쪽 수평 방향, top은 화면에 담을 가장 높은 고도, side는 태양을 놓을 쪽(1 오른쪽, -1 왼쪽)이다.
 */
export function skyShot({ aspect, flat, top, side = 1, distance = 4.6, height = 1.3, below = 31 }) {
  const fov = top + below;
  const half = Math.atan(Math.tan(rad(fov / 2)) * aspect);
  const pitch = rad(top - fov / 2);
  const look = flat.clone().applyAxisAngle(UP, side * half * 0.5);
  const toBoard = look.clone().applyAxisAngle(UP, side * half * 0.3);
  const position = toBoard.multiplyScalar(-distance).setY(height);
  const target = look.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch)).multiplyScalar(distance).add(position);
  return { position, target, fov };
}

function makeTrees(relief) {
  const next = seeded(11);
  const count = 90;
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x8fae78 }), count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = next() * Math.PI * 2;
    const r = 34 + next() * 26;
    const s = (0.35 + next() * 0.55) * relief;
    dummy.position.set(Math.cos(a) * r, s * 0.8, Math.sin(a) * r);
    dummy.scale.set(s, s * (1 + next() * 0.5), s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }
  return m;
}

/** 가운데는 눈부시게 희고 둘레로 갈수록 옅어지는 태양 */
function sunTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.085, "rgba(255,255,248,1)");
  r.addColorStop(0.1, "rgba(255,247,205,.92)");
  r.addColorStop(0.16, "rgba(255,236,165,.5)");
  r.addColorStop(0.32, "rgba(255,226,150,.2)");
  r.addColorStop(0.62, "rgba(255,224,160,.06)");
  r.addColorStop(1, "rgba(255,224,160,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
