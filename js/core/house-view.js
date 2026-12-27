/** 마당에서, 또는 방 안에 앉아서 보는 한옥. 처마 길이와 집의 방향, 날씨를 바꿀 수 있다. */
import * as THREE from "three";
import { Stage } from "./stage.js";
import { makeSunlight, seeded, seasonValue, setSunlight, toWorld } from "./nature.js";
import { Horizon } from "./horizon.js";
import { HanokSet } from "./hanok.js";
import { SunRay } from "./sun-ray.js";
import { HANOK, RAIN_SLANT, landing } from "./house.js";
import { sunDirection, altitude } from "./astro.js";

const rad = THREE.MathUtils.degToRad;
const TOP = 13; // 빗방울이 나타나는 높이

export class HouseView extends Stage {
  constructor(canvas, quality, layer) {
    super(canvas, quality, { fov: 40, orbit: { min: 6, max: 48, floor: 0.4 } });
    this.horizon = new Horizon(this.scene, { relief: 3.2, onLoad: () => (this.dirty = true) });
    this.snow = { value: 0 };
    this.house = new HanokSet({ snow: this.snow });
    this.turn = new THREE.Group();
    this.yard = new THREE.Mesh(new THREE.CircleGeometry(12.5, 72), new THREE.MeshStandardMaterial({ color: 0xd9c49c, roughness: 1 }));
    this.yard.rotation.x = -Math.PI / 2;
    this.yard.position.y = 0.012;
    this.yard.receiveShadow = true;
    this.turn.add(this.house.group);
    this.light = makeSunlight({ size: 13, distance: 44, mapSize: quality.shadow, radius: 1.6 });
    this.ambient = new THREE.HemisphereLight(0xcfe2ff, 0xb8a47c, 1.5);
    this.rain = makeRain();
    this.scene.add(this.turn, this.yard, this.light, this.light.target, this.ambient, this.rain);
    this.mode = "yard";
    this.sunRay = new SunRay(this, layer, { arc: 1.9 });
  }

  /** 처마 끝을 스쳐 바닥에 닿는 햇빛. 집 뒤에서 오는 햇빛은 지붕에 닿는다. */
  #drawRay(dir, overhang) {
    const front = new THREE.Vector3(-Math.cos(rad(this.facing)), 0, -Math.sin(rad(this.facing)));
    const side = new THREE.Vector3(-front.z, 0, front.x);
    const spot = landing({ toward: dir.dot(front), up: dir.y, overhang });
    const foot = spot ? front.multiplyScalar(spot.front).addScaledVector(side, 1.2).setY(spot.y + 0.03) : new THREE.Vector3(0, HANOK.eave + 2.6, 0);
    this.sunRay.show(foot, dir);
  }

  setState(state) {
    const { orbitDeg, hour, overhang, facing, rain } = state;
    this.now = { ...state };
    const dir = toWorld(sunDirection(orbitDeg, hour));
    const alt = altitude(orbitDeg, hour);
    const day = this.horizon.setSun(dir, alt, orbitDeg);
    setSunlight(this.light, dir, alt, 44);
    if (rain) this.light.intensity *= 0.06;
    this.ambient.intensity = (0.15 + day * 1.35) * (rain ? 1.15 : 1);
    this.horizon.setCloudy(rain);
    this.snow.value = rain ? 0 : seasonValue([0, 0, 0, 1], orbitDeg);
    this.yard.material.color.setHex(rain ? 0xa08c69 : 0xd9c49c).lerp(new THREE.Color(0xe8edf3), this.snow.value * 0.85);
    this.house.show(overhang);
    const turned = facing !== this.facing;
    this.facing = facing;
    this.turn.rotation.y = -rad(facing);
    this.rain.visible = rain;
    this.animated = rain && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const u = this.rain.material.uniforms;
    u.uFacing.value.set(-Math.cos(rad(facing)), -Math.sin(rad(facing)));
    u.uHalf.value.set(HANOK.depth / 2 + overhang, HANOK.width / 2 + 1.3);
    if (rain || alt < 0.5 || this.mode !== "yard") this.sunRay.hide();
    else this.#drawRay(dir, overhang);
    if (turned && this.width && this.mode === "room") this.resetView();
    this.dirty = true;
  }

  /** yard는 마당에서 집을, room은 마루 끝에 앉아 처마와 하늘을 본다. */
  setMode(mode) {
    this.mode = mode;
    this.setState(this.now);
    this.resetView();
  }

  fit(aspect) {
    if (this.mode === "room") {
      this.camera.fov = 80;
      const front = new THREE.Vector3(-Math.cos(rad(this.facing)), 0, -Math.sin(rad(this.facing)));
      const seat = new THREE.Vector3(-2.5, HANOK.floor + 0.8, 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rad(this.facing));
      return this.view.look(seat, front.setY(0.5));
    }
    this.camera.fov = 40;
    const v = Math.tan(rad(20));
    const dist = Math.max(4.6 / v, 8.6 / (v * aspect));
    const way = new THREE.Vector3(-0.8, 0.3, 0.52).normalize();
    this.view.around(way.multiplyScalar(dist).add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3(0, 2.1, 0));
  }

  render(dt) {
    if (this.animated) this.rain.material.uniforms.uTime.value += dt;
    super.render(dt);
  }
}

/** 집 앞에서 비스듬히 날리는 빗줄기. 지붕과 처마가 가린 곳에는 떨어지지 않는다. */
function makeRain() {
  const next = seeded(5);
  const count = 2600;
  const base = [];
  const end = [];
  for (let i = 0; i < count; i++) {
    const p = [(next() - 0.5) * 34, next(), (next() - 0.5) * 34];
    base.push(...p, ...p);
    end.push(0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(base, 3));
  g.setAttribute("aEnd", new THREE.Float32BufferAttribute(end, 1));
  const m = new THREE.LineSegments(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uFacing: { value: new THREE.Vector2(-1, 0) }, uHalf: { value: new THREE.Vector2(3, 6) } },
      vertexShader: `attribute float aEnd; uniform float uTime; uniform vec2 uFacing, uHalf; varying float vShow;
        void main() {
          float y = mod(position.y * ${TOP}.0 - uTime * 13.0, ${TOP}.0);
          float slant = ${Math.tan(rad(RAIN_SLANT)).toFixed(4)};
          vec2 p = position.xz + uFacing * slant * y;
          // 빗줄기를 처마 높이까지 거슬러 올라가 지붕에 걸리는지 본다
          vec2 q = p + uFacing * slant * max(0.0, ${HANOK.eave} - y);
          vec2 house = abs(vec2(dot(q, uFacing), dot(q, vec2(-uFacing.y, uFacing.x))));
          float roof = ${HANOK.eave} + 2.3 * (1.0 - max(house.x / uHalf.x, house.y / uHalf.y));
          vShow = house.x < uHalf.x && house.y < uHalf.y && y < roof ? 0.0 : 1.0;
          y += aEnd * 0.42;
          p += uFacing * slant * aEnd * 0.42;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, y, p.y, 1.0);
        }`,
      fragmentShader: `varying float vShow; void main() { if (vShow < 0.5) discard; gl_FragColor = vec4(0.86, 0.93, 1.0, 0.5); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}
