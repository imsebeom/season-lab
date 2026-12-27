/** 하늘을 둥근 지붕으로 나타내고 네 계절의 태양이 지나가는 길을 그린다. */
import * as THREE from "three";
import { Stage, Tube } from "./stage.js";
import { grassTexture, makeSun, makeSunlight, seasonColor, setSunlight, toWorld, GRASS } from "./nature.js";
import { makeHanok } from "./hanok.js";
import { sunDirection, altitude, noonAltitude } from "./astro.js";

const R = 5;
const rad = THREE.MathUtils.degToRad;

export class DomeView extends Stage {
  constructor(canvas, quality, layer, seasons) {
    super(canvas, quality, { fov: 32, orbit: { min: 8, max: 45, floor: 0.4 } });
    this.seasons = seasons;
    this.scene.background = new THREE.Color(0x0d1f45);
    this.#addGround();
    this.#addDome();
    this.light = makeSunlight({ size: 5.5, distance: 14, mapSize: quality.shadow });
    this.ambient = new THREE.HemisphereLight(0xcfe2ff, 0x6d7a52, 1.5);
    this.sun = makeSun(0.24);
    this.scene.add(this.light, this.light.target, this.ambient, this.sun);

    // 봄과 가을의 길은 같으므로 한 줄로 그린다
    this.paths = seasons.filter((s) => s.id !== "autumn").map((s) => {
      const tube = new Tube(this.scene, new THREE.Color(s.color).lerp(new THREE.Color(0xffffff), 0.25), 0.035);
      const pts = [];
      for (let h = 0; h <= 24; h += 0.25) {
        const d = sunDirection(s.orbit, h);
        if (d.up > -0.005) pts.push(toWorld(d, R));
      }
      tube.set(pts);
      return { ...s, tube };
    });
    this.ray = new Tube(this.scene, 0xffe48a, 0.018);
    this.arc = new Tube(this.scene, 0xffffff, 0.03);
    this.base = new Tube(this.scene, 0xffffff, 0.018, 0.8);
    this.beads = Array.from({ length: 25 }, () => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      this.scene.add(b);
      return b;
    });
    for (const [t, x, z] of [["북", 1, 0], ["남", -1, 0], ["동", 0, 1], ["서", 0, -1]]) this.addLabel(layer, t, "label-way", () => new THREE.Vector3(x * (R + 0.75), 0, z * (R + 0.75)));
    this.noon = this.addLabel(layer, "", "label-angle", () => this.anglePoint);
    this.names = this.paths.map((p) => this.addLabel(layer, p.id === "spring" ? "봄, 가을" : p.name, `label-${p.id}`, () => (this.showAll || p.on ? toWorld(sunDirection(p.orbit, 14.2), R + 0.5) : null)));
    this.showAll = true;
  }

  #addGround() {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.35, R + 0.2, 0.35, 96), [
      new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1 }),
      new THREE.MeshStandardMaterial({ map: grassTexture(5, () => (this.dirty = true)), roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: 0x6d5236 }),
    ]);
    disc.position.y = -0.18;
    disc.receiveShadow = true;
    this.grass = disc.material[1];
    const house = makeHanok();
    house.scale.setScalar(0.15);
    this.scene.add(disc, house);
  }

  #addDome() {
    const pts = [];
    const push = (a, b) => pts.push(a.clone(), b.clone());
    const at = (alt, az) => new THREE.Vector3(Math.cos(rad(alt)) * Math.cos(rad(az)), Math.sin(rad(alt)), Math.cos(rad(alt)) * Math.sin(rad(az))).multiplyScalar(R);
    for (const alt of [0, 30, 60]) for (let a = 0; a < 360; a += 4) push(at(alt, a), at(alt, a + 4));
    for (let az = 0; az < 180; az += 45) for (let a = 0; a < 180; a += 4) push(at(a, az), at(a + 4, az));
    this.scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8fb2ee, transparent: true, opacity: 0.38 })));
    this.scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(R, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x6fa4ee, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false }),
      ),
    );
  }

  setState({ orbitDeg, hour, showAll }) {
    const s = sunDirection(orbitDeg, hour);
    const alt = altitude(orbitDeg, hour);
    const dir = toWorld(s);
    this.showAll = showAll;
    const at = (p) => p.orbit === orbitDeg || (p.id === "spring" && orbitDeg === 180);
    for (const p of this.paths) {
      p.on = at(p);
      p.tube.mesh.visible = showAll || p.on;
      p.tube.mesh.material.transparent = true;
      p.tube.mesh.material.opacity = p.on ? 1 : 0.4;
    }
    this.beads.forEach((b, h) => {
      const d = sunDirection(orbitDeg, h);
      b.visible = d.up > 0;
      b.position.copy(toWorld(d, R));
    });
    this.sun.visible = alt > -1;
    this.sun.position.copy(dir).multiplyScalar(R);
    setSunlight(this.light, dir, alt, 14);
    this.ambient.intensity = 0.35 + 1.2 * THREE.MathUtils.smoothstep(alt, -7, 14);
    seasonColor(GRASS, orbitDeg, this.grass.color);
    this.ray.set(alt > 0 ? [new THREE.Vector3(0, 0.02, 0), dir.clone().multiplyScalar(R)] : null);

    // 남중 고도: 남쪽 지평선에서 정오의 태양까지 잰 각
    const top = noonAltitude(orbitDeg);
    const arc = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(-Math.cos(rad((top * i) / 24)), Math.sin(rad((top * i) / 24)), 0).multiplyScalar(2.6));
    this.arc.set(arc);
    this.base.set([new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(-R, 0.03, 0)]);
    const m = rad(top * 0.34); // 가운데에 두면 여름에 「서」 이름표와 겹친다
    this.anglePoint = new THREE.Vector3(-Math.cos(m), Math.sin(m), 0).multiplyScalar(3.25);
    this.noon.el.textContent = `남중 고도 ${top.toFixed(1)}°`;
    this.dirty = true;
  }

  fit(aspect) {
    const v = rad(this.camera.fov) / 2;
    const dist = Math.max(4.2 / Math.tan(v), 6.3 / (Math.tan(v) * aspect)) + 1.5;
    // 남동쪽에서 내려다보아 세 길이 겹치지 않게 한다
    const target = new THREE.Vector3(0, 1.75, 0);
    this.view.around(new THREE.Vector3(-0.52, 0.36, 0.86).normalize().multiplyScalar(dist).add(target), target);
  }
}
