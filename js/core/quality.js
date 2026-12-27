/**
 * 화질을 정한다. 첫 화면에서 고른 화질이 있으면 그것을 쓰고, 없으면 기기 정보로 고른다.
 * 움직임이 끊기면 해상도를 단계적으로 낮춘다.
 */
const LEVELS = [
  { name: "가볍게", texture: "2k", segments: 64, shadow: 1024 },
  { name: "보통", texture: "2k", segments: 96, shadow: 2048 },
  { name: "선명하게", texture: "4k", segments: 160, shadow: 2048 },
];
export const LEVEL_NAMES = LEVELS.map((l) => l.name);
const KEY = "season-lab-quality";

/** 고른 화질의 번호. 자동이면 null. 저장을 막은 브라우저에서는 늘 자동이다. */
export function savedLevel() {
  try {
    const v = localStorage.getItem(KEY);
    return v !== null && LEVELS[v] ? Number(v) : null;
  } catch {
    return null;
  }
}

export function saveLevel(level) {
  try {
    if (level === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, level);
  } catch {
    // 저장하지 못하면 자동으로 남는다
  }
}

function autoLevel(maxTextureSize) {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4; // 아이패드는 알려 주지 않는다
  if (cores <= 2 || memory <= 2) return 0;
  // 태블릿은 코어가 많아도 그래픽 성능이 낮고 쉽게 뜨거워진다
  if (cores <= 4 || memory <= 4 || maxTextureSize < 4096 || matchMedia("(pointer: coarse)").matches) return 1;
  return 2;
}

export function pickQuality(maxTextureSize) {
  const asked = new URLSearchParams(location.search).get("q");
  const chosen = asked !== null && LEVELS[asked] ? Number(asked) : savedLevel();
  const level = chosen ?? autoLevel(maxTextureSize);
  // 크롬북처럼 화소 배율이 1인 화면에서도 단계마다 차이가 나게 한다
  const pixelRatio = [Math.min(devicePixelRatio * 0.8, 1), Math.min(devicePixelRatio, 1.5), Math.min(chosen === 2 ? Math.max(devicePixelRatio, 1.5) : devicePixelRatio, 2)][level];
  return { ...LEVELS[level], level, pixelRatio, keep: chosen === 2 };
}

/** 최근 프레임 시간의 가운뎃값을 보고 느리면 렌더 해상도를 낮춘다. 다시 올리지는 않는다(깜빡임 방지). */
export class FrameGovernor {
  constructor(onSlow) {
    this.onSlow = onSlow;
    this.times = [];
    this.sum = 0;
  }
  tick(ms) {
    if (ms <= 1000) {
      this.times.push(ms);
      this.sum += ms;
      // 아주 느린 기기에서도 3초 안에 판단한다
      if (this.times.length < 90 && (this.sum < 3000 || this.times.length < 5)) return;
      if (this.times.sort((a, b) => a - b)[this.times.length >> 1] > 34) this.onSlow();
    } // 1초를 넘으면 탭을 옮겼다가 돌아온 경우다
    this.times = [];
    this.sum = 0;
  }
}
