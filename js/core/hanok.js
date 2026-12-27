/** 남쪽을 보고 앉은 기와집. x 북쪽, z 동쪽이고 길이 단위는 1m다. */
import * as THREE from "three";
import { snowy } from "./nature.js";
import { HANOK } from "./house.js";

export { HANOK };

export function makeHanok({ snow = { value: 0 }, clip = null, overhang = HANOK.overhang } = {}) {
  const { depth: D, width: W, floor, eave } = HANOK;
  const group = new THREE.Group();
  const X = D / 2 + overhang;
  const Z = W / 2 + 1.3;
  const planes = clip ? [clip] : null;
  const mat = (props, withSnow = false) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, clippingPlanes: planes, ...props });
    return withSnow ? snowy(m, snow) : m;
  };
  const wood = mat({ color: 0x8a5a34 });
  const darkWood = mat({ color: 0x5e3a22 });
  const plaster = mat({ color: 0xf1ebdc, roughness: 0.95 });
  const boards = mat({ map: plankTexture(), roughness: 0.55 });
  const add = (geometry, material, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // 기단, 댓돌, 마루
  add(new THREE.BoxGeometry(D + 2.6, 0.45, W + 2), mat({ map: stoneTexture(), roughness: 0.95 }, true), 0, 0.225, 0);
  add(new THREE.BoxGeometry(0.5, 0.2, 1.8), mat({ color: 0xa9a498 }, true), -D / 2 - 0.45, 0.55, 0);
  add(new THREE.BoxGeometry(D + 0.3, 0.14, W + 0.2), boards, 0, floor - 0.07, 0);
  add(new THREE.BoxGeometry(D - 0.2, 0.3, W - 0.4), darkWood, 0, 0.58, 0);

  // 기둥과 도리
  const top = floor + 2.5;
  const bays = 4;
  for (let i = 0; i <= bays; i++) {
    const z = -W / 2 + (i * W) / bays;
    for (const x of [-D / 2, D / 2]) add(new THREE.CylinderGeometry(0.13, 0.14, 2.5, 16), wood, x, floor + 1.25, z);
    add(new THREE.BoxGeometry(D + 0.3, 0.24, 0.2), wood, 0, top + 0.06, z);
  }
  for (const x of [-D / 2, D / 2]) add(new THREE.BoxGeometry(0.24, 0.3, W + 0.5), wood, x, top + 0.05, 0);

  // 벽: 뒤와 옆은 흰 벽, 앞쪽 양 끝 칸은 창호, 가운데 두 칸은 트인 마루
  const bay = W / bays;
  const wall = (x, z, w, alongZ) => {
    add(new THREE.BoxGeometry(alongZ ? 0.12 : w, 2.4, alongZ ? w : 0.12), plaster, x, floor + 1.2, z);
    add(new THREE.BoxGeometry(alongZ ? 0.16 : w, 0.14, alongZ ? w : 0.16), wood, x, floor + 0.75, z);
  };
  for (let i = 0; i < bays; i++) wall(D / 2, -W / 2 + bay * (i + 0.5), bay - 0.26, true);
  for (const z of [-W / 2, W / 2]) wall(0, z, D - 0.26, false);
  for (const z of [-bay, bay]) wall(0, z, D - 0.26, false);
  const door = mat({ map: latticeTexture(), roughness: 0.9 });
  for (const z of [-W / 2 + bay / 2, W / 2 - bay / 2]) add(new THREE.BoxGeometry(0.08, 2.4, bay - 0.26), door, -D / 2, floor + 1.2, z);

  group.add(makeRoof({ X, Z, W, eave, mat, darkWood, wood }));
  return group;
}

/** 처마 길이가 다른 집을 필요할 때 만들어 두고 바꿔 보여 준다. */
export class HanokSet {
  constructor(options) {
    this.options = options;
    this.group = new THREE.Group();
    this.houses = new Map();
  }
  show(overhang) {
    if (!this.houses.has(overhang)) {
      const house = makeHanok({ ...this.options, overhang });
      this.houses.set(overhang, house);
      this.group.add(house);
    }
    for (const [key, house] of this.houses) house.visible = key === overhang;
  }
}

function makeRoof({ X, Z, W, eave, mat, darkWood, wood }) {
  const roof = new THREE.Group();
  const RISE = 2.15;
  const ridgeZ = W / 2 - 1.1;
  const THICK = 0.2;
  // t는 용마루 0, 처마 끝 1. 위로 갈수록 가팔라지는 곡선에 귀퉁이를 들어 올린다
  const height = (t, s) => eave + THICK + RISE * Math.pow(1 - t, 1.45) + 0.42 * Math.pow(Math.abs(s), 5) * t * t;
  const point = (side, s, t, lift = 0) => {
    const half = ridgeZ + (Z - ridgeZ) * t;
    const y = height(t, s) + lift;
    if (side === "front") return new THREE.Vector3(-X * t, y, half * s);
    if (side === "back") return new THREE.Vector3(X * t, y, -half * s);
    if (side === "east") return new THREE.Vector3(X * t * s, y, half);
    return new THREE.Vector3(-X * t * s, y, -half);
  };
  const patch = (side, lift, flip) => {
    const cols = 48;
    const rows = 20;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const s = (i / cols) * 2 - 1;
        const t = j / rows;
        const p = point(side, s, t, lift);
        pos.push(p.x, p.y, p.z);
        uv.push((side === "front" || side === "back" ? p.z : p.x) / 0.34, (t * 3.6) / 0.34);
        if (i < cols && j < rows) {
          const a = j * (cols + 1) + i;
          const b = a + cols + 1;
          flip ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const tile = tileTexture();
  const tiles = mat({ map: tile, bumpMap: tile, bumpScale: 3, roughness: 0.72 }, true);
  const under = mat({ color: 0x9a6b43, side: THREE.DoubleSide });
  for (const side of ["front", "back", "east", "west"]) {
    const up = new THREE.Mesh(patch(side, 0, false), tiles);
    const low = new THREE.Mesh(patch(side, -THICK, true), under);
    up.castShadow = up.receiveShadow = low.castShadow = low.receiveShadow = true;
    roof.add(up, low);
    // 처마 끝의 막새
    const edge = [];
    for (let i = 0; i <= 40; i++) edge.push(point(side, (i / 40) * 2 - 1, 1, -THICK / 2));
    const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 80, THICK * 0.52, 6), mat({ color: 0x4a4e55 }, true));
    lip.castShadow = true;
    roof.add(lip);
  }
  // 용마루와 내림마루
  const ridge = mat({ color: 0x43474e }, true);
  const bar = (points, r) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, r, 8), ridge);
    m.castShadow = true;
    roof.add(m);
  };
  const crown = [];
  for (let i = 0; i <= 12; i++) {
    const s = (i / 12) * 2 - 1;
    crown.push(new THREE.Vector3(0, eave + THICK + RISE + 0.12 + 0.16 * s * s, (ridgeZ + 0.12) * s));
  }
  bar(crown, 0.2);
  for (const side of ["front", "back"]) {
    for (const s of [-1, 1]) bar(Array.from({ length: 13 }, (_, i) => point(side, s, i / 12, 0.07)), 0.13);
  }
  // 서까래
  const count = 34;
  const rafters = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.055, 1.7, 8), wood ?? darkWood, count * 2);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let n = 0;
  for (const side of ["front", "back"]) {
    for (let i = 0; i < count; i++) {
      const s = ((i + 0.5) / count) * 1.84 - 0.92;
      const a = point(side, s, 0.99, -THICK - 0.06);
      // 귀퉁이에서는 옆 지붕면을 뚫지 않게 짧게 자른다
      const b = point(side, s, Math.max(0.55, (Math.abs(a.z) - ridgeZ) / (Z - ridgeZ) + 0.06), -THICK - 0.06);
      b.z = a.z;
      const length = Math.max(0.01, Math.min(1.7, a.distanceTo(b)));
      const dir = b.clone().sub(a).normalize();
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      m4.compose(a.addScaledVector(dir, length / 2), q, new THREE.Vector3(1, length / 1.7, 1));
      rafters.setMatrixAt(n++, m4);
    }
  }
  roof.add(rafters);
  return roof;
}

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  return t;
}

const tileTexture = () =>
  canvasTexture(64, 64, (g) => {
    const grad = g.createLinearGradient(0, 0, 64, 0);
    for (const [at, color] of [[0, "#2c3036"], [0.25, "#3a3f47"], [0.32, "#555b65"], [0.5, "#878e99"], [0.68, "#555b65"], [0.75, "#3a3f47"], [1, "#2c3036"]]) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(20,22,26,.55)";
    g.fillRect(0, 58, 64, 6);
  });

const plankTexture = () =>
  canvasTexture(256, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(${27 + (i % 3) * 2} 45% ${44 + ((i * 5) % 7)}%)`;
      g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = "rgba(50,25,8,.55)";
      g.fillRect(0, i * 32, 256, 2);
    }
  }, [2, 3]);

const stoneTexture = () =>
  canvasTexture(512, 128, (g) => {
    g.fillStyle = "#8d887c";
    g.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 2; y++) {
      for (let x = -1; x < 6; x++) {
        g.fillStyle = `hsl(42 9% ${66 + ((x * 7 + y * 5 + 20) % 10)}%)`;
        g.beginPath();
        g.roundRect(x * 92 + y * 46 + 3, y * 64 + 3, 86, 58, 9);
        g.fill();
      }
    }
  }, [2, 1]);

const latticeTexture = () =>
  canvasTexture(256, 256, (g) => {
    g.fillStyle = "#f3ead2";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#7a4e2c";
    for (let i = 0; i <= 256; i += 128) g.fillRect(Math.max(0, i - 8), 0, 16, 256);
    g.fillRect(0, 0, 256, 12);
    g.fillRect(0, 244, 256, 12);
    g.fillRect(0, 176, 256, 80);
    for (let i = 16; i < 256; i += 16) g.fillRect(i - 1, 12, 3, 164);
    for (const y of [40, 56, 72, 104, 120, 136, 160]) g.fillRect(0, y, 256, 3);
  });
