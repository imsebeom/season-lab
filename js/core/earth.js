/**
 * NASA 월별 위성사진을 입힌 지구. 낮과 밤, 바다의 반짝임, 구름, 대기를 셰이더로 그린다.
 * 태양빛은 평행광으로 다룬다. 모형에서 태양과 지구가 가깝더라도 고도가 실제와 같게 나온다.
 */
import * as THREE from "three";
import { LATITUDE, LONGITUDE } from "./astro.js";

const SEASONS = ["mar", "jun", "sep", "dec"];
const rad = THREE.MathUtils.degToRad;

const surfaceVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPositionW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const surfaceFragment = /* glsl */ `
  uniform sampler2D dayA, dayB, nightMap, cloudMap;
  uniform float seasonMix, cloudShift;
  uniform vec3 sunDir;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPositionW;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 view = normalize(cameraPosition - vPositionW);
    float sun = dot(n, sunDir);
    float daylight = smoothstep(-0.06, 0.16, sun);

    vec3 ground = mix(texture2D(dayA, vUv).rgb, texture2D(dayB, vUv).rgb, seasonMix);
    float ocean = smoothstep(0.004, 0.03, ground.b - ground.r) * (1.0 - smoothstep(0.25, 0.5, ground.g));
    vec3 color = ground * (max(sun, 0.0) * 2.7 + 0.08 * daylight);

    float glint = pow(max(dot(reflect(-sunDir, n), view), 0.0), 42.0);
    color += vec3(1.0, 0.86, 0.62) * glint * ocean * 0.55;

    // 지구는 도는데 구름은 조금 늦게 따라오게 해 살아 있는 느낌을 준다
    float cloud = texture2D(cloudMap, vUv + vec2(cloudShift, 0.0)).r;
    color = mix(color, vec3(1.35) * max(sun, 0.0) + vec3(0.012, 0.016, 0.03), cloud * 0.8);

    vec3 lights = texture2D(nightMap, vUv).rgb;
    lights = max(lights - 0.03, 0.0) * vec3(1.0, 0.78, 0.45) * 2.6;
    color += (lights + ground * vec3(0.10, 0.14, 0.26)) * (1.0 - daylight) * (1.0 - cloud * 0.5);

    float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
    color += vec3(0.22, 0.5, 1.0) * rim * smoothstep(-0.25, 0.35, sun) * 0.75;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const airFragment = /* glsl */ `
  uniform vec3 sunDir;
  varying vec3 vNormalW;
  varying vec3 vPositionW;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 view = normalize(cameraPosition - vPositionW);
    float edge = pow(clamp(1.0 + dot(n, view) * 1.0, 0.0, 1.0), 1.0);
    float glow = pow(clamp(-dot(n, view), 0.0, 1.0), 2.4) * 2.2;
    float lit = smoothstep(-0.35, 0.5, dot(n, sunDir));
    gl_FragColor = vec4(vec3(0.25, 0.55, 1.0) * glow * lit * edge, glow * lit);
    #include <colorspace_fragment>
  }`;

/** 위도선 위에서 낮인 부분과 밤인 부분을 다른 색으로 칠한다. */
const latitudeFragment = /* glsl */ `
  uniform vec3 sunDir;
  uniform vec3 center;
  varying vec3 vPositionW;
  void main() {
    float sun = dot(normalize(vPositionW - center), sunDir);
    vec3 c = mix(vec3(0.16, 0.34, 0.75), vec3(1.0, 0.72, 0.05), smoothstep(-0.01, 0.01, sun));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export class Earth {
  constructor({ radius, quality, loader, anisotropy }) {
    this.radius = radius;
    this.sunDir = new THREE.Vector3(0, 0, -1);
    this.center = new THREE.Vector3();

    const load = (file, srgb = true) => {
      const t = loader.load(new URL(`../../assets/earth/${file}`, import.meta.url).href);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      return t;
    };
    this.days = SEASONS.map((s) => load(`earth_${s}_${quality.texture}.webp`));

    /** root(자리) > tilt(자전축 기울기) > spin(자전) */
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.spin = new THREE.Group();
    this.root.add(this.tilt);
    this.tilt.add(this.spin);

    this.uniforms = {
      dayA: { value: this.days[0] },
      dayB: { value: this.days[1] },
      nightMap: { value: load("earth_night_2k.webp") },
      cloudMap: { value: load("clouds_2k.webp", false) },
      seasonMix: { value: 0 },
      cloudShift: { value: 0 },
      sunDir: { value: this.sunDir },
      center: { value: this.center },
    };
    const sphere = new THREE.SphereGeometry(radius, quality.segments, quality.segments / 2);
    this.spin.add(
      new THREE.Mesh(
        sphere,
        new THREE.ShaderMaterial({
          uniforms: this.uniforms,
          vertexShader: surfaceVertex,
          fragmentShader: surfaceFragment,
        }),
      ),
    );
    this.root.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.07, 64, 48),
        new THREE.ShaderMaterial({
          uniforms: this.uniforms,
          vertexShader: surfaceVertex,
          fragmentShader: airFragment,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    this.axis = makeAxis(radius);
    this.tilt.add(this.axis);
    this.tilt.add(this.#makeLatitudeRing());
    this.site = this.#makeSite();
    this.spin.add(this.site);
  }

  #makeLatitudeRing() {
    const p = rad(LATITUDE);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(this.radius * Math.cos(p) * 1.012, this.radius * 0.011, 8, 160),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: surfaceVertex,
        fragmentShader: latitudeFragment,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = this.radius * Math.sin(p) * 1.012;
    return ring;
  }

  /** 우리나라 자리에 세운 측정판과 막대 */
  #makeSite() {
    const site = new THREE.Group();
    const lat = rad(LATITUDE);
    const lon = rad(LONGITUDE);
    const up = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
    site.position.copy(up).multiplyScalar(this.radius);
    site.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const r = this.radius;
    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.018, 40),
      new THREE.MeshBasicMaterial({ color: 0xf6f8fb }),
    );
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.011, r * 0.011, r * 0.16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe4572e }),
    );
    stick.position.y = r * 0.08;
    site.add(board, stick);
    return site;
  }

  /** 자전축 북쪽 끝의 위치 */
  northTip() {
    return new THREE.Vector3(0, this.radius * 1.72, 0).applyEuler(this.tilt.rotation).add(this.center);
  }

  /** orbitDeg는 공전 위치, hour는 우리나라의 시각 */
  update({ orbitDeg, hour, tiltDeg, position }) {
    this.root.position.copy(position);
    this.center.copy(position);
    this.sunDir.copy(position).negate().normalize();
    this.tilt.rotation.z = rad(tiltDeg);

    // 자전축을 기준으로 태양이 있는 쪽을 찾고, 정오에 우리나라가 그쪽을 보게 돌린다
    const local = this.sunDir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -rad(tiltDeg));
    const noon = Math.atan2(local.x, local.z);
    this.spin.rotation.y = noon + rad((hour - 12) * 15) - rad(90 + LONGITUDE);

    const phase = (((orbitDeg % 360) + 360) % 360) / 90;
    const i = Math.floor(phase) % 4;
    this.uniforms.dayA.value = this.days[i];
    this.uniforms.dayB.value = this.days[(i + 1) % 4];
    this.uniforms.seasonMix.value = phase - Math.floor(phase);
    this.uniforms.cloudShift.value = orbitDeg / 720;
  }
}

/** 자전축. 북쪽 끝을 붉게 해 기울어진 방향을 멀리서도 알아보게 한다. */
export function makeAxis(radius, { opacity = 1 } = {}) {
  const group = new THREE.Group();
  const mat = (color) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.022, radius * 0.022, radius * 3, 12), mat(0xdfe7f2));
  const north = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.085, radius * 0.24, 20), mat(0xff5a36));
  north.position.y = radius * 1.6;
  group.add(rod, north);
  return group;
}
