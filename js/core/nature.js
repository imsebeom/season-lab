/**
 * 바깥 풍경에 함께 쓰는 하늘, 땅, 산, 햇빛, 눈.
 * 바깥 장면의 좌표는 모두 x 북쪽, y 위, z 동쪽이다.
 */
import * as THREE from "three";

export const toWorld = (s, r = 1) => new THREE.Vector3(s.north, s.up, s.east).multiplyScalar(r);
export const colors = (...hex) => hex.map((c) => new THREE.Color(c));

/** 봄, 여름, 가을, 겨울의 풀빛 */
export const GRASS = colors(0xc9d99a, 0xa9cf7e, 0xd9b877, 0xe9edf2);

/** 네 계절의 값 사이를 공전 위치에 맞게 잇는다. */
export function seasonValue(values, orbitDeg) {
  const phase = (((orbitDeg % 360) + 360) % 360) / 90;
  const i = Math.floor(phase) % 4;
  const k = THREE.MathUtils.smoothstep(phase - Math.floor(phase), 0.15, 0.85);
  return THREE.MathUtils.lerp(values[i], values[(i + 1) % 4], k);
}

export function seasonColor(list, orbitDeg, target = new THREE.Color()) {
  const phase = (((orbitDeg % 360) + 360) % 360) / 90;
  const i = Math.floor(phase) % 4;
  const k = THREE.MathUtils.smoothstep(phase - Math.floor(phase), 0.15, 0.85);
  return target.copy(list[i]).lerp(list[(i + 1) % 4], k);
}

/** 태양의 높이에 따라 낮, 노을, 밤으로 바뀌는 하늘과 구름 */
export class SkyDome {
  constructor(radius) {
    this.uniforms = {
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      day: { value: 1 },
      dusk: { value: 0 },
      cloud: { value: 0.55 },
      gray: { value: 0 },
      time: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.uniforms,
        vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 sunDir; uniform float day, dusk, cloud, time, gray; varying vec3 vDir;
          float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
          void main() {
            vec3 d = normalize(vDir);
            float up = pow(clamp(d.y, 0.0, 1.0), 0.5);
            vec3 noon = mix(vec3(0.62, 0.80, 0.93), vec3(0.10, 0.33, 0.70), up);
            vec3 night = mix(vec3(0.030, 0.05, 0.13), vec3(0.008, 0.014, 0.05), up);
            vec3 c = mix(night, noon, day);
            float near = max(dot(d, normalize(sunDir)), 0.0);
            c = mix(c, vec3(0.95, 0.42, 0.16), dusk * (1.0 - up) * (0.35 + 0.65 * pow(near, 3.0)));
            c += vec3(1.0, 0.85, 0.6) * pow(near, 90.0) * 0.35 * day;
            if (d.y > 0.01) {
              vec2 p = d.xz / (d.y + 0.16) * 1.15 + time * 0.004;
              float m = smoothstep(0.5, 0.82, fbm(p)) * smoothstep(0.02, 0.2, d.y) * cloud;
              vec3 lit = mix(vec3(0.05, 0.06, 0.1), mix(vec3(0.98), vec3(1.0, 0.72, 0.5), dusk), day);
              c = mix(c, lit, m);
            }
            c = mix(c, mix(vec3(0.55, 0.59, 0.65), vec3(0.36, 0.41, 0.48), up) * (0.08 + 0.92 * day), gray * 0.85);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  /** 하늘빛을 맞추고 밝기(0 밤 ~ 1 낮)를 돌려준다. */
  setSun(dir, alt) {
    const day = THREE.MathUtils.smoothstep(alt, -7, 14);
    this.uniforms.sunDir.value.copy(dir);
    this.uniforms.day.value = day;
    this.uniforms.dusk.value = Math.exp(-Math.pow((alt - 1) / 9, 2));
    return day;
  }
}

export function setSunlight(light, dir, alt, distance, center = new THREE.Vector3()) {
  light.position.copy(dir).multiplyScalar(distance).add(center);
  light.target.position.copy(center);
  light.intensity = 3.4 * THREE.MathUtils.smoothstep(alt, 0, 12);
  light.color.setHSL(0.1, 1, THREE.MathUtils.lerp(0.62, 0.93, THREE.MathUtils.smoothstep(alt, 0, 30)));
}

export function makeSunlight({ size, distance, mapSize, radius = 2.2 }) {
  const light = new THREE.DirectionalLight(0xfff1d8, 3);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(mapSize);
  Object.assign(light.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: distance * 2 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.radius = radius;
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = size > 10 ? 0.05 : 0;
  return light;
}

export function makeSun(radius) {
  const sun = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false, fog: false }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  halo.scale.setScalar(radius * 9.6);
  sun.add(halo);
  return sun;
}

export function grassTexture(repeat, onLoad) {
  const t = new THREE.TextureLoader().load(new URL("../../assets/ground/grass_1k.webp", import.meta.url).href, onLoad);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

export function makeField(radius, repeat, onLoad) {
  const field = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.MeshStandardMaterial({ map: grassTexture(repeat, onLoad), roughness: 1 }));
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  return field;
}

/** 지평선을 빙 둘러선 산줄기 한 겹. radius는 가운데에서 떨어진 거리다. */
export function makeHill(radius, height, color, seed) {
  const steps = 240;
  const [slow, fast] = [Math.round(radius * 0.11), Math.round(radius * 0.29)]; // 한 바퀴 돌아 이어지게 정수로 맞춘다
  const pos = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const y = height * (0.55 + 0.28 * Math.sin(a * slow + seed) + 0.17 * Math.sin(a * fast + seed * 2.3));
    pos.push(Math.cos(a) * radius, 0, Math.sin(a) * radius, Math.cos(a) * radius, y, Math.sin(a) * radius);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.userData.color = new THREE.Color(color);
  m.position.y = -0.1;
  return m;
}

/** 재료의 윗면에 눈이 쌓이게 한다. amount는 { value: 0~1 } */
export function snowy(material, amount) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uSnow = amount;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSnow;").replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      float snowUp = inverseTransformDirection(normal, viewMatrix).y;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98), uSnow * smoothstep(0.3, 0.7, snowUp));`,
    );
  };
  return material;
}

function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,236,170,.95)");
  r.addColorStop(0.3, "rgba(255,205,90,.4)");
  r.addColorStop(1, "rgba(255,180,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** 늘 같은 배치가 나오는 난수 */
export function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
