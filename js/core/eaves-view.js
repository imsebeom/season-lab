/**
 * 한옥을 반으로 잘라 앞쪽에서 비스듬히 본 모습. 처마가 계절마다 햇빛을 막거나 들인다.
 * 옆에서 똑바로 보면 봄과 가을에는 햇빛의 기울기가 하루 내내 같아 보여, 태양이 뜨고 지는 것이 드러나게 돌려 본다.
 */
import * as THREE from "three";
import { Stage, Tube } from "./stage.js";
import { SkyDome, makeField, makeHill, makeSunlight, seasonColor, setSunlight, toWorld, GRASS } from "./nature.js";
import { SunRay } from "./sun-ray.js";
import { HanokSet } from "./hanok.js";
import { HANOK, RAIN_SLANT, frontOf, landing } from "./house.js";
import { sunDirection, altitude } from "./astro.js";

const SLICE = -0.5; // 햇빛을 그리는 자리. 잘린 면에서 조금 안쪽이다

export class EavesView extends Stage {
  /** turn은 옆에서 앞쪽으로 돌아가 보는 각도다. 정오만 볼 때는 0이 알맞다 */
  constructor(canvas, quality, layer, { turn = 0 } = {}) {
    super(canvas, quality, { fov: 24 });
    this.renderer.localClippingEnabled = true;
    this.sky = new SkyDome(150);
    this.field = makeField(90, 14, () => (this.dirty = true));
    this.scene.add(this.sky.mesh, this.field, makeHill(75, 6, 0x9dbccf, 1.2), makeHill(62, 4, 0x7ba48c, 4.1));
    this.house = new HanokSet({ clip: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02) });
    this.scene.add(this.house.group);
    this.light = makeSunlight({ size: 8, distance: 30, mapSize: quality.shadow, radius: 1.5 });
    this.ambient = new THREE.HemisphereLight(0xcfe2ff, 0xb8a47c, 1.9);
    this.scene.add(this.light, this.light.target, this.ambient);
    this.rain = new Tube(this.scene, 0x4fa3ff, 0.045);
    this.patch = new Tube(this.scene, 0xffb703, 0.075);
    this.turn = THREE.MathUtils.degToRad(turn);
    this.sunRay = new SunRay(this, layer, { sun: 7, arc: 1.4 });
  }

  /** 정한 때가 없으면 단면과 나란한 정오의 햇빛으로 비교한다. 집의 앞쪽이 늘 왼쪽이다. */
  setState({ orbitDeg, hour = 12, overhang = HANOK.overhang, facing = 0, rain = false }) {
    const f = frontOf(facing);
    const turned = (s) => new THREE.Vector3(-(s.north * f.north + s.east * f.east), s.up, s.north * f.east - s.east * f.north);
    const dir = turned(sunDirection(orbitDeg, hour));
    const alt = altitude(orbitDeg, hour);
    const day = this.sky.setSun(dir, alt);
    this.sky.uniforms.cloud.value = rain ? 1.6 : 0.55;
    setSunlight(this.light, dir, alt, 30);
    if (rain) this.light.intensity *= 0.06;
    this.ambient.intensity = 0.2 + 1.7 * day;
    seasonColor(GRASS, orbitDeg, this.field.material.color);
    this.house.show(overhang);
    const slant = Math.tan(THREE.MathUtils.degToRad(RAIN_SLANT));
    const from = rain ? new THREE.Vector3(-slant, 1, 0).normalize() : dir;
    const spot = landing({ toward: -from.x, up: from.y, overhang });
    const center = spot ? new THREE.Vector3(-spot.front, spot.y + 0.02, SLICE) : new THREE.Vector3(-HANOK.depth / 2, HANOK.floor, SLICE);
    this.rain.set(rain ? [center, center.clone().addScaledVector(from, 9)] : null);
    if (rain || alt < 0.5) this.sunRay.hide();
    else {
      const path = [];
      for (let t = 4; t <= 20; t += 0.5) {
        const d = turned(sunDirection(orbitDeg, t));
        if (d.y > 0) path.push(d);
      }
      this.sunRay.show(spot && center, dir, path, center); // 집 뒤에서 오는 햇빛은 닿는 곳이 없어 태양만 그린다
    }
    this.patch.mesh.material.color.setHex(rain ? 0x2f7fe0 : 0xffb703);
    const deep = spot?.inside && (rain || alt >= 0.5) && spot.front < HANOK.depth / 2 - 0.01;
    this.patch.set(deep ? [new THREE.Vector3(-HANOK.depth / 2, HANOK.floor + 0.03, SLICE), new THREE.Vector3(-spot.front, HANOK.floor + 0.03, SLICE)] : null);
    this.dirty = true;
  }

  fit(aspect) {
    const v = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const dist = Math.max(4.7 / Math.tan(v), 7.2 / (Math.tan(v) * aspect));
    this.camera.position.set(-1.1 - Math.sin(this.turn) * dist, 3.4 + dist * 0.06, Math.cos(this.turn) * dist);
    this.camera.lookAt(-1.1, 3.55, 0);
  }
}
