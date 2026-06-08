import { useEffect, useRef, useState } from "react";

// ease-out cubic — 빠르게 시작해 끝에서 감속.
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * 숫자를 직전 표시값에서 target 으로 duration(ms) 동안 부드럽게 보간한다.
 * requestAnimationFrame 기반, 외부 라이브러리 없음.
 *
 * - 최초 마운트 시 0 → target 으로 카운트업.
 * - target 이 바뀔 때만 재생되고, 같으면 정지 상태 유지(불필요한 재생 없음).
 * - 애니메이션 도중 target 이 또 바뀌면 현재 표시값에서 이어서 보간(점프 없음).
 *
 * 표시 측에서 정수/소수 포맷(Math.round·toFixed)을 적용한다.
 */
export function useCountUp(target: number, duration = 400): number {
  const [value, setValue] = useState(0);
  // 마지막으로 그린 값 — 보간 중 target 변경 시 이어붙이기 위한 시작점.
  const valueRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = valueRef.current;
    if (from === target) return;

    let startTs: number | null = null;
    const tick = (ts: number) => {
      if (startTs === null) startTs = ts;
      const progress = Math.min((ts - startTs) / duration, 1);
      const current = from + (target - from) * easeOut(progress);
      valueRef.current = current;
      setValue(current);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        valueRef.current = target;
        setValue(target);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return value;
}
