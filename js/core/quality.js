/**
 * 기기에 맞는 화질을 고른다. 처음에는 기기 정보로 정하고,
 * 움직임이 끊기면 해상도를 단계적으로 낮춘다.
 */
const LEVELS = [
  { pixelRatio: 1, texture: "2k", segments: 64, shadow: 1024 },
  { pixelRatio: 1.5, texture: "2k", segments: 96, shadow: 2048 },
  { pixelRatio: 2, texture: "4k", segments: 160, shadow: 2048 },
];

export function pickQuality(maxTextureSize) {
  const forced = new URLSearchParams(location.search).get("q");
  if (forced !== null && LEVELS[forced]) return { ...LEVELS[forced], level: Number(forced) };
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  let level = 2;
  if (cores <= 4 || memory <= 4 || maxTextureSize < 4096) level = 1;
  if (cores <= 2 || memory <= 2) level = 0;
  return { ...LEVELS[level], level };
}

/** 최근 프레임 시간을 보고 느리면 렌더 해상도를 낮춘다. 다시 올리지는 않는다(깜빡임 방지). */
export class FrameGovernor {
  constructor(onSlow) {
    this.onSlow = onSlow;
    this.reset();
  }
  reset() {
    this.sum = 0;
    this.count = 0;
  }
  tick(ms) {
    if (ms > 250) return this.reset(); // 탭을 옮겼다가 돌아온 경우
    this.sum += ms;
    this.count += 1;
    if (this.count < 90) return;
    if (this.sum / this.count > 34) this.onSlow();
    this.reset();
  }
}
