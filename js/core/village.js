/** 네 계절이 바뀌는 마을. 도입, 계절 축제, 태양광 발전기, 첫 화면에서 함께 쓴다. */
import * as THREE from "three";
import { Stage } from "./stage.js";
import { SkyDome, GRASS, colors, grassTexture, makeSun, makeSunlight, seasonColor, seasonValue, seeded, setSunlight, snowy, toWorld } from "./nature.js";
import { makeHanok } from "./hanok.js";
import { sunDirection, altitude, TILT } from "./astro.js";

const rad = THREE.MathUtils.degToRad;
const SNOW = [0, 0, 0, 1];

/** 봄, 여름, 가을, 겨울의 잎 색과 크기 */
const PLANTS = {
  cherry: { colors: colors(0xffc4d6, 0x6fa33f, 0xd9772f, 0x8a7a66), size: [0.95, 1, 0.8, 0] },
  maple: { colors: colors(0xa9d160, 0x4f9136, 0xe0391c, 0x8a7a66), size: [0.8, 1, 0.92, 0] },
  ginkgo: { colors: colors(0xb7d862, 0x67a53a, 0xffc61a, 0x8a7a66), size: [0.8, 1, 0.92, 0] },
  pine: { colors: colors(0x4f8a48, 0x3d7c3c, 0x4a7a3e, 0x3d6b44), size: [1, 1, 1, 1] },
  bush: { colors: colors(0xffd92e, 0x5c9a3a, 0xc9672b, 0x8a7a66), size: [1, 1, 0.8, 0] },
  rice: { colors: colors(0xa5d65a, 0x6db53a, 0xf0bf3c, 0xc9b184), size: [0.4, 0.95, 1.05, 0.22] },
};

export const CAMERAS = {
  wide: { from: [-25, 8.5, 23], to: [1.5, 3.4, -2.5], fov: 34 },
  hero: { from: [-27, 5.2, 21], to: [1, 5.4, -4], fov: 36 },
  panel: { from: [-19.5, 4.6, 16.5], to: [-6.5, 2.7, 5], fov: 34 },
};

export class VillageView extends Stage {
  constructor(canvas, quality, { camera = "wide", panel = false, orbit = true } = {}) {
    super(canvas, quality, { fov: CAMERAS[camera].fov, exposure: 1.02, orbit: orbit ? { min: 9, max: 62, floor: 1.2 } : null });
    this.mode = "village";
    this.preset = CAMERAS[camera];
    this.animated = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.snow = { value: 0 };
    this.time = { value: 0 };
    this.random = seeded(7);
    this.leaves = [];
    this.scene.fog = new THREE.Fog(0xb9d3e6, 60, 210);
    this.sky = new SkyDome(400);
    this.scene.add(this.sky.mesh);
    this.#addLight();
    this.#addLand();
    this.#addPaddies();
    this.hanok = makeHanok({ snow: this.snow });
    this.hanok.position.set(4.5, 0, -4.5);
    this.scene.add(this.hanok);
    this.#addTrees();
    this.#addPole();
    this.#addSnowman();
    this.#addAir();
    if (panel) this.#addPanel();
  }

  #addLight() {
    this.light = makeSunlight({ size: 27, distance: 60, mapSize: this.quality.shadow * 1.5, radius: 2.5 });
    this.ambient = new THREE.HemisphereLight(0xcfe4ff, 0x7c7a58, 1.3);
    this.sun = makeSun(7);
    this.scene.add(this.light, this.light.target, this.ambient, this.sun);
  }

  #addLand() {
    const g = new THREE.PlaneGeometry(260, 260, 130, 130);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, landHeight(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    this.grass = snowy(new THREE.MeshStandardMaterial({ map: grassTexture(60, () => (this.dirty = true)), roughness: 1 }), this.snow);
    const land = new THREE.Mesh(g, this.grass);
    land.receiveShadow = true;
    this.scene.add(land);

    // 집 앞마당과 길
    const yard = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      snowy(new THREE.MeshStandardMaterial({ color: 0xcdb58c, roughness: 1, transparent: true, map: softDisc() }), this.snow),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.scale.set(8.5, 8.5, 1);
    yard.position.set(-0.5, 0.035, -3);
    yard.receiveShadow = true;
    this.scene.add(yard);

    // 겹겹이 둘러선 산
    this.ridges = [
      { r: 190, h: 40, seed: 3, tint: colors(0x9db9cc, 0x8fb0c4, 0xa9b3c0, 0xc3d0dd) },
      { r: 150, h: 27, seed: 11, tint: colors(0x8fb08e, 0x5f8f6c, 0xb39a72, 0xaab8c6) },
      { r: 115, h: 15, seed: 23, tint: colors(0x8fb76a, 0x4d8246, 0xb5894f, 0x9aa9b6) },
    ].map((o) => {
      const m = new THREE.Mesh(ridgeGeometry(o), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true, fog: false }));
      m.userData.tint = o.tint;
      this.scene.add(m);
      return m;
    });
  }

  #addPaddies() {
    this.water = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.1 });
    snowy(this.water, this.snow);
    const bank = snowy(new THREE.MeshStandardMaterial({ color: 0x8f8a55, roughness: 1 }), this.snow);
    const rice = [];
    const plots = [
      [-13, -8, 10, 9],
      [-13, -18.5, 10, 9],
      [-24.5, -10, 10, 13],
    ];
    for (const [x, z, w, d] of plots) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.07, z);
      pool.receiveShadow = true;
      this.scene.add(pool);
      for (const [dx, dz, bw, bd] of [[-w / 2, 0, 0.6, d + 0.6], [w / 2, 0, 0.6, d + 0.6], [0, -d / 2, w, 0.6], [0, d / 2, w, 0.6]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.34, bd), bank);
        b.position.set(x + dx, 0.1, z + dz);
        b.castShadow = b.receiveShadow = true;
        this.scene.add(b);
      }
      const step = this.quality.level === 0 ? 0.85 : 0.52;
      for (let a = -w / 2 + 0.6; a < w / 2 - 0.4; a += step) {
        for (let c = -d / 2 + 0.6; c < d / 2 - 0.4; c += step) {
          rice.push({ at: [x + a + this.#jitter(0.1), 0.05, z + c + this.#jitter(0.1)], size: 0.95 + this.#jitter(0.15), out: [0, 1, 0.15] });
        }
      }
    }
    this.#foliage("rice", rice, riceTexture(), { upright: true, wind: 0.05 });
  }

  #jitter(amount) {
    return (this.random() - 0.5) * 2 * amount;
  }

  #addTrees() {
    const spots = [
      ["maple", 13, -13, 1.15], ["ginkgo", 15, -4, 1.35], ["cherry", 13.5, 4.5, 1.15], ["pine", 18, 9, 1.3], ["maple", 11.5, 11, 1.1],
      ["pine", 20, -9, 1.5], ["pine", 9, -17, 1.25], ["cherry", 3, -17.5, 1.15], ["ginkgo", 22, 2, 1.4], ["maple", 21, -17, 1.4],
      ["cherry", -2, 11.5, 1.05], ["cherry", 5, 14.5, 1.1], ["pine", 25, 16, 1.6], ["maple", 28, -4, 1.5], ["pine", 14, -23, 1.5],
      ["ginkgo", 3, -26, 1.3], ["pine", 27, -26, 1.8], ["maple", -7, -29, 1.4], ["pine", -17, -31, 1.5], ["ginkgo", 17, 21, 1.4], ["maple", -28, -26, 1.3],
    ];
    const kinds = { cherry: [], maple: [], ginkgo: [], pine: [], bush: [] };
    const wood = [];
    const per = [55, 120, 190][this.quality.level];
    for (const [kind, x, z, s] of spots) {
      const y = landHeight(x, z);
      const base = new THREE.Vector3(x, y, z);
      if (kind === "pine") {
        wood.push(limb(base, base.clone().add(new THREE.Vector3(this.#jitter(0.3), 5.4 * s, this.#jitter(0.3))), 0.2 * s));
        for (let i = 0; i < per * 1.2; i++) {
          const k = Math.sqrt(this.random());
          const tier = Math.ceil(k * 5) / 5;
          const a = this.random() * Math.PI * 2;
          const r = (0.25 + tier * 1.75) * s * Math.sqrt(this.random()) * (0.75 + 0.25 * k);
          const h = (6.3 - tier * 4.7 + this.#jitter(0.25)) * s;
          kinds.pine.push({ at: [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], size: 0.85 * s, out: [Math.cos(a), 0.65, Math.sin(a)] });
        }
        continue;
      }
      const fork = base.clone().add(new THREE.Vector3(this.#jitter(0.2), 1.9 * s, this.#jitter(0.2)));
      wood.push(limb(base, fork, 0.2 * s));
      const heart = base.clone().add(new THREE.Vector3(0, 3.7 * s, 0));
      const tips = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + this.#jitter(0.3);
        const tip = heart.clone().add(new THREE.Vector3(Math.cos(a) * 1.55 * s, (0.2 + this.#jitter(0.9)) * s, Math.sin(a) * 1.55 * s));
        if (i === 0) tip.copy(heart).setY(heart.y + 1.35 * s);
        const mid = fork.clone().lerp(tip, 0.55).add(new THREE.Vector3(0, 0.25 * s, 0));
        wood.push(limb(fork, mid, 0.09 * s), limb(mid, tip, 0.05 * s));
        for (let k = 0; k < 2; k++) {
          const twig = tip.clone().add(new THREE.Vector3(this.#jitter(0.8), 0.35 + this.#jitter(0.5), this.#jitter(0.8)).multiplyScalar(s));
          wood.push(limb(mid.clone().lerp(tip, 0.4 + 0.4 * k), twig, 0.028 * s));
        }
        tips.push(tip);
      }
      for (let i = 0; i < per; i++) {
        const tip = tips[i % tips.length];
        const v = new THREE.Vector3(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).normalize().multiplyScalar(1.05 * s * Math.cbrt(this.random()));
        const at = tip.clone().add(v);
        const out = at.clone().sub(heart).normalize().addScaledVector(v.clone().normalize(), 0.5).normalize();
        kinds[kind].push({ at: at.toArray(), size: 0.92 * s, out: out.toArray() });
      }
    }
    // 담장 대신 심은 개나리
    for (let i = 0; i < 15 * (1 + this.quality.level); i++) {
      const row = this.random();
      const at = [-4.5 + this.#jitter(0.5), 0.35 + this.random() * 0.75, -11.5 + row * 4.5];
      kinds.bush.push({ at, size: 0.75, out: [-0.4, 0.8, this.#jitter(0.6)] });
      kinds.bush.push({ at: [8 + this.#jitter(0.5), 0.35 + this.random() * 0.8, 3.5 + row * 5], size: 0.8, out: [-0.4, 0.8, this.#jitter(0.6)] });
    }
    const leaf = leafTexture();
    for (const [kind, items] of Object.entries(kinds)) this.#foliage(kind, items, kind === "pine" ? needleTexture() : leaf, { wind: kind === "pine" ? 0.03 : 0.07 });

    const bark = snowy(new THREE.MeshStandardMaterial({ color: 0x6b4d38, roughness: 1 }), this.snow);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 1, 1, 8), bark, wood.length);
    wood.forEach((m, i) => trunks.setMatrixAt(i, m));
    trunks.castShadow = trunks.receiveShadow = true;
    this.scene.add(trunks);
  }

  /** 잎 뭉치 그림을 붙인 판을 한꺼번에 그린다. 색과 크기는 계절마다 바꾼다. */
  #foliage(kind, items, map, { upright = false, wind }) {
    const plane = new THREE.PlaneGeometry(1.5, 1.5);
    if (upright) plane.scale(0.62, 0.8, 1).translate(0, 0.55, 0);
    const out = new Float32Array(items.length * 3);
    plane.setAttribute("aOut", new THREE.InstancedBufferAttribute(out, 3));
    const uniforms = { uLeaf: { value: 1 }, uTime: this.time };
    const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 aOut; uniform float uLeaf, uTime;")
        .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\ntransformedNormal = normalize(normalMatrix * aOut);")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          transformed *= uLeaf;
          transformed.x += sin(uTime * 1.5 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7) * ${wind.toFixed(3)} * (0.4 + position.y);`,
        );
      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
    };
    if (kind === "pine" || upright) snowy(material, this.snow);
    const mesh = new THREE.InstancedMesh(plane, material, items.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      e.set(upright ? 0 : this.#jitter(1.2), this.random() * Math.PI * 2, upright ? 0 : this.random() * Math.PI * 2);
      m4.compose(new THREE.Vector3(...it.at), q.setFromEuler(e), new THREE.Vector3().setScalar(it.size));
      mesh.setMatrixAt(i, m4);
      out.set(it.out, i * 3);
      const light = 0.82 + this.random() * 0.36;
      mesh.setColorAt(i, c.setRGB(light, light * (0.94 + this.random() * 0.1), light * 0.95));
    });
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.leaves.push({ mesh, uniforms, spec: PLANTS[kind], shadow: !upright });
  }

  /** 그림자 길이를 비교하기 쉬운 깃대 */
  #addPole() {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4, 16), new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.35, metalness: 0.3 }));
    pole.position.set(-7.5, 2, 3.2);
    pole.castShadow = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.3 }));
    ball.position.set(-7.5, 4.1, 3.2);
    ball.castShadow = true;
    this.pole = new THREE.Group();
    this.pole.add(pole, ball);
    this.scene.add(this.pole);
  }

  #addSnowman() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x22262e });
    const ball = (r, x, y, z, m) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m);
      b.position.set(x, y, z);
      b.castShadow = b.receiveShadow = true;
      g.add(b);
    };
    ball(0.75, 0, 0.6, 0, white);
    ball(0.5, 0, 1.62, 0, white);
    ball(0.055, -0.44, 1.74, 0.2, dark);
    ball(0.055, -0.38, 1.74, 0.36, dark);
    for (const y of [0.55, 0.85]) ball(0.05, -0.62, y, 0.38, dark);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0xf0711d }));
    nose.position.set(-0.55, 1.6, 0.38);
    nose.rotation.set(0.95, 0, 1.1);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.1, 12, 32), new THREE.MeshStandardMaterial({ color: 0xd0342c, roughness: 1 }));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.24;
    g.add(nose, scarf);
    g.position.set(-5.2, 0, -1.2);
    this.snowman = g;
    this.scene.add(g);
  }

  /** 꽃잎, 낙엽, 눈송이 */
  #addAir() {
    const count = [0, 260, 520][this.quality.level];
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([-24 + this.random() * 44, this.random() * 16, -24 + this.random() * 44], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.air = { uTime: this.time, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uFall: { value: 1 }, uSize: { value: 1 } };
    const points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.air,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float uTime, uFall, uSize; varying float vTurn;
          void main() {
            vec3 p = position; float k = fract(sin(dot(position.xz, vec2(12.9, 78.2))) * 43758.5);
            p.y = mod(position.y - uTime * uFall * (0.6 + k * 0.6), 16.0);
            p.x += sin(uTime * 0.7 + k * 30.0) * 0.9; p.z += cos(uTime * 0.5 + k * 20.0) * 0.9;
            vTurn = uTime * (0.6 + k) + k * 9.0;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = min(uSize * (0.7 + k * 0.6) * 300.0 / -mv.z, 14.0); gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying float vTurn;
          void main() {
            vec2 p = gl_PointCoord - 0.5; float c = cos(vTurn), s = sin(vTurn);
            p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.y *= 1.7;
            gl_FragColor = vec4(uColor, uAlpha * smoothstep(0.5, 0.36, length(p)));
            #include <colorspace_fragment>
          }`,
      }),
    );
    points.frustumCulled = false;
    this.scene.add(points);
  }

  #addPanel() {
    this.pole.visible = false;
    this.snowman.position.set(1, 0, 6);
    const frame = new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.35, metalness: 0.6 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 2.6, 20), frame);
    post.position.set(-6.5, 1.3, 5);
    post.castShadow = true;
    this.panel = new THREE.Group();
    this.panel.position.set(-6.5, 2.7, 5);
    this.panel.rotation.order = "YXZ";
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 3.3), frame);
    const cells = new THREE.Mesh(new THREE.PlaneGeometry(5.04, 3.14), new THREE.MeshStandardMaterial({ map: cellTexture(), roughness: 0.18, metalness: 0.35 }));
    cells.rotation.x = -Math.PI / 2;
    cells.position.y = 0.065;
    board.castShadow = true;
    cells.receiveShadow = true;
    this.panel.add(board, cells);
    this.scene.add(post, this.panel);
  }

  /** tilt는 눕힌 상태에서 세운 각도, azimuth는 남쪽에서 서쪽으로 돌린 각도 */
  setPanel(tilt, azimuth) {
    // 판의 앞면(+z)이 남쪽(-x)을 보게 한 뒤, 서쪽(-z)으로 돌린다
    this.panel.rotation.set(rad(tilt), rad(-90 - azimuth), 0);
    this.dirty = true;
  }

  setState({ orbitDeg, hour, tiltDeg = TILT }) {
    const dir = toWorld(sunDirection(orbitDeg, hour, tiltDeg));
    const alt = altitude(orbitDeg, hour, tiltDeg);
    const day = this.sky.setSun(dir, alt);
    this.sky.uniforms.cloud.value = seasonValue([0.6, 0.85, 0.35, 0.75], orbitDeg);
    setSunlight(this.light, dir, alt, 60, new THREE.Vector3(-3, 0, -3));
    this.ambient.intensity = 0.16 + day * seasonValue([1.35, 1.3, 1.25, 1.2], orbitDeg);
    this.sun.position.copy(dir).multiplyScalar(300);
    this.sun.visible = alt > -2;
    this.sunDir = dir;
    if (this.mode === "sun" && !this.view.moved) this.#faceSun();
    this.scene.fog.color.setRGB(0.55, 0.72, 0.84).multiplyScalar(0.03 + 0.97 * day);

    this.snow.value = seasonValue(SNOW, orbitDeg);
    seasonColor(GRASS, orbitDeg, this.grass.color);
    seasonColor(WATER, orbitDeg, this.water.color);
    for (const l of this.leaves) {
      seasonColor(l.spec.colors, orbitDeg, l.mesh.material.color);
      const size = seasonValue(l.spec.size, orbitDeg);
      l.uniforms.uLeaf.value = size;
      l.mesh.visible = size > 0.03;
      l.mesh.castShadow = l.shadow && size > 0.6;
    }
    for (const m of this.ridges) seasonColor(m.userData.tint, orbitDeg, m.material.color).multiplyScalar(0.05 + 0.95 * day);
    this.snowman.visible = this.snow.value > 0.6;
    this.#setAir(orbitDeg, day);
    this.dirty = true;
  }

  #setAir(orbitDeg, day) {
    const at = Math.round(orbitDeg / 90) % 4;
    const near = 1 - Math.min(1, Math.abs(orbitDeg / 90 - Math.round(orbitDeg / 90)) / 0.4);
    const kind = [
      { color: 0xffc9da, size: 0.32, fall: 0.8, alpha: 0.95 },
      { color: 0xffffff, size: 0.1, fall: 0, alpha: 0 },
      { color: 0xd8602a, size: 0.4, fall: 1.1, alpha: 0.9 },
      { color: 0xffffff, size: 0.3, fall: 1.3, alpha: 0.9 },
    ][at];
    this.air.uColor.value.set(kind.color).multiplyScalar(0.12 + 0.88 * day);
    this.air.uSize.value = kind.size;
    this.air.uFall.value = kind.fall;
    this.air.uAlpha.value = kind.alpha * near;
  }

  fit(aspect) {
    const { from, to, fov } = this.preset;
    // 세로로 긴 화면에서는 뒤로 물러나 마을의 폭을 유지한다
    const back = Math.max(1, 1.45 / aspect);
    const a = new THREE.Vector3(...to);
    if (this.mode === "sun") return this.#faceSun();
    this.camera.fov = Math.min(62, fov * back);
    if (this.view) return this.view.around(new THREE.Vector3(...from), a);
    this.camera.position.set(...from);
    this.camera.lookAt(a);
  }

  /** village는 마을을 밖에서, sun은 마당에 서서 태양 쪽을 올려다본다. */
  setMode(mode) {
    this.mode = mode;
    this.resetView();
  }

  /** 태양이 화면 위쪽에 오게 고개를 든다. 태양이 낮으면 땅의 그림자까지 함께 보인다. */
  #faceSun() {
    const alt = THREE.MathUtils.radToDeg(Math.asin(this.sunDir.y));
    const pitch = rad(THREE.MathUtils.clamp(alt - 27, 9, 60));
    const flat = new THREE.Vector3(this.sunDir.x, 0, this.sunDir.z).normalize();
    this.camera.fov = 74;
    this.view.look(new THREE.Vector3(1.4, 1.9, 5.2), flat.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch)));
  }

  /** 지금 장면을 정한 크기의 그림으로 돌려준다. */
  snapshot(width, height) {
    const { width: w, height: h } = this;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    if (!this.view.moved) this.fit(width / height);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    c.getContext("2d").drawImage(this.canvas, 0, 0);
    if (w && h) this.resize();
    return c;
  }

  render(dt) {
    if (this.animated) {
      this.time.value += dt;
      this.sky.uniforms.time.value = this.time.value;
    }
    super.render();
  }
}

const WATER = colors(0x9dbfd2, 0x5f7f55, 0xa98d58, 0xb9aa8c);

/** 집과 논이 있는 가운데는 평평하고, 뒤쪽(북쪽)으로 갈수록 완만하게 높아진다. */
function landHeight(x, z) {
  const back = THREE.MathUtils.smoothstep(x, 9, 70) * 7;
  const roll = THREE.MathUtils.smoothstep(Math.hypot(x + 3, z + 3), 22, 60);
  return back + roll * (Math.sin(x * 0.07 + 1) + Math.cos(z * 0.09)) * 0.9;
}

function limb(from, to, radius) {
  const dir = to.clone().sub(from);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return new THREE.Matrix4().compose(from.clone().lerp(to, 0.5), q, new THREE.Vector3(radius, dir.length(), radius));
}

function ridgeGeometry({ r, h, seed }) {
  const steps = 360;
  const pos = [];
  const col = [];
  const idx = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    let y = 0;
    for (const [f, k] of [[3, 0.34], [7, 0.24], [13, 0.15], [29, 0.08], [61, 0.035]]) y += k * Math.abs(Math.sin(a * f * 0.5 + seed * f));
    pos.push(Math.cos(a) * r, -3, Math.sin(a) * r, Math.cos(a) * r, h * (0.28 + y), Math.sin(a) * r);
    // 아래로 갈수록 안개에 묻힌다
    col.push(1.25, 1.22, 1.16, 0.9, 0.92, 0.95);
    if (i < steps) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function paint(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const leafTexture = () =>
  paint(256, (g) => {
    const random = seeded(5);
    for (let i = 0; i < 74; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * 104;
      const v = 170 + random() * 85;
      g.save();
      g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      g.rotate(random() * Math.PI * 2);
      g.fillStyle = `rgb(${v} ${v} ${v})`;
      g.beginPath();
      g.ellipse(0, 0, 17, 9.5, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

const needleTexture = () =>
  paint(256, (g) => {
    const random = seeded(9);
    g.lineCap = "round";
    for (let i = 0; i < 260; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * 92;
      const b = a + (random() - 0.5) * 1.6;
      const v = 140 + random() * 115;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      g.strokeStyle = `rgb(${v} ${v} ${v})`;
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(b) * 30, y + Math.sin(b) * 30);
      g.stroke();
    }
  });

const riceTexture = () =>
  paint(256, (g) => {
    const random = seeded(3);
    for (let i = 0; i < 30; i++) {
      const x = 90 + random() * 76;
      const lean = (x - 128) * 1.5 + (random() - 0.5) * 30;
      const v = 165 + random() * 90;
      g.strokeStyle = `rgb(${v} ${v} ${v})`;
      g.lineWidth = 6.5;
      g.beginPath();
      g.moveTo(x, 256);
      g.quadraticCurveTo(x + lean * 0.2, 120, x + lean, 24 + random() * 70);
      g.stroke();
    }
  });

const softDisc = () =>
  paint(256, (g) => {
    const r = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.72, "rgba(255,255,255,.92)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });

const cellTexture = () =>
  paint(512, (g) => {
    g.fillStyle = "#c9d3e2";
    g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 5; y++) {
        const grad = g.createLinearGradient(x * 64, y * 102, x * 64 + 64, y * 102 + 102);
        grad.addColorStop(0, "#14306e");
        grad.addColorStop(1, "#0b1c48");
        g.fillStyle = grad;
        g.fillRect(x * 64 + 3, y * 102.4 + 3, 58, 96.4);
        g.fillStyle = "rgba(190,205,230,.5)";
        for (const k of [20, 42]) g.fillRect(x * 64 + k, y * 102.4 + 3, 1.6, 96.4);
      }
    }
  });
