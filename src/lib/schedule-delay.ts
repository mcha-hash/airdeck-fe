// 운항 스케줄 지연 계산 — schedule-list-panel / schedule-card 공유 헬퍼.
//
// BE 의 delayMinutes 가 자정 wrap 시 modulo 1440 으로 잘못 계산되는 케이스
// (예: ETD 07:00 / ATD 06:59 → 1439m) 를 우회하기 위해 FE 에서 직접 계산.
//
// 시각(HH:mm 또는 HH:mm:ss) 두 개의 분 단위 차이를 반환.
// - 양수: 지연 (planned 보다 늦음)
// - 0: 정시
// - 음수: 조기 (planned 보다 빠름)
// - null: 비교 불가 (둘 중 하나 없음 또는 파싱 실패)
//
// 자정 wrap 보정: 12시간 이상 차이가 나면 반대 방향으로 24시간 보정.

// 정시(on-time) 허용 범위 (분). |diff| ≤ 이 값이면 정시 처리.
// 추후 user-settings(BE) 에 `onTimeThresholdMin` 필드 추가되면 이 상수를 대체.
export const ON_TIME_THRESHOLD_MIN = 10;

export function isOnTime(mins: number | null): boolean {
  return mins !== null && Math.abs(mins) <= ON_TIME_THRESHOLD_MIN;
}

// CONFIRMED 인데 실제 시간상 ETD(+유예)를 지났는데도 ATD 가 기록되지 않은 "출발 미기록" 판정.
// - etd/atd 는 시각만 있는 LocalTime("HH:mm[:ss]"), 날짜는 flightDate("YYYY-MM-DD") 라
//   `flightDate + etd` 를 합쳐 datetime 으로 만들어 now 와 비교한다 (타임존 suffix 없음 → 브라우저 로컬/KST).
// - graceMin: ETD 직후 노이즈 방지용 유예(분). 기본 ON_TIME_THRESHOLD_MIN(10).
// - ATD 가 입력되면 자동으로 IN_FLIGHT 로 전이되므로, CONFIRMED + ATD 없음 = 출발 미기록.
export function isDepartureOverdue(
  schedule: {
    status?: string;
    flightDate?: string | null;
    etd?: string | null;
    atd?: string | null;
  },
  now: Date = new Date(),
  graceMin: number = ON_TIME_THRESHOLD_MIN
): boolean {
  const status = (schedule.status ?? "").toUpperCase().replace(/-/g, "_");
  if (status !== "CONFIRMED") return false;
  if (schedule.atd) return false; // 실제 출발 기록됨
  if (!schedule.flightDate || !schedule.etd) return false;
  const etdDt = new Date(`${schedule.flightDate}T${schedule.etd}`);
  if (Number.isNaN(etdDt.getTime())) return false;
  return now.getTime() > etdDt.getTime() + graceMin * 60_000;
}

// CONFIRMED 또는 IN_FLIGHT 인데 실제 시간상 ETA(+유예)를 지났는데도 ATA 가 기록되지 않은 "도착 미기록" 판정.
// - ATA 가 입력되면 자동 FINISHED 로 전이되므로, ATA 없음 + ETA 경과 = 도착 미기록.
// - CONFIRMED 포함(운영 결정): 출발 미기록이라도 ETA 까지 지났으면 도착 경고도 함께 노출(이중 경고 허용).
// - 단거리 운항 가정으로 flightDate+eta 를 그대로 datetime 으로 사용(자정 wrap 미고려).
export function isArrivalOverdue(
  schedule: {
    status?: string;
    flightDate?: string | null;
    eta?: string | null;
    ata?: string | null;
  },
  now: Date = new Date(),
  graceMin: number = ON_TIME_THRESHOLD_MIN
): boolean {
  const status = (schedule.status ?? "").toUpperCase().replace(/-/g, "_");
  if (status !== "CONFIRMED" && status !== "IN_FLIGHT") return false;
  if (schedule.ata) return false; // 실제 도착 기록됨
  if (!schedule.flightDate || !schedule.eta) return false;
  const etaDt = new Date(`${schedule.flightDate}T${schedule.eta}`);
  if (Number.isNaN(etaDt.getTime())) return false;
  return now.getTime() > etaDt.getTime() + graceMin * 60_000;
}
// PLANNED 인데 출발일이 leadDays(기본 2일) 이내로 임박했는데도 아직 확정(CONFIRMED)되지
// 않은 "확정 누락" 위험 판정.
// - PLANNED 는 계획만 잡힌 미확정 상태라, 운항하려면 CONFIRMED 로 전이되어야 한다.
//   출발이 임박했는데도 PLANNED 에 머물면 PIC·FPL·W&B·브리핑 준비가 진행 안 됐을 가능성이 높다.
// - 롤링 시간(48h)이 아니라 "오늘 날짜 기준 D-leadDays" 달력 기준으로 판정한다.
//   flightDate("YYYY-MM-DD") 가 오늘 ~ 오늘+leadDays 사이(과거 포함)면 경고.
// - 이미 출발일이 지난 PLANNED 도 포함(D-day 인데 미확정 = 더 위험).
export function isConfirmationOverdue(
  schedule: {
    status?: string;
    flightDate?: string | null;
  },
  now: Date = new Date(),
  leadDays: number = 2
): boolean {
  const status = (schedule.status ?? "").toUpperCase().replace(/-/g, "_");
  if (status !== "PLANNED") return false;
  if (!schedule.flightDate) return false;
  // now(로컬) 기준 오늘부터 leadDays 일 뒤까지의 날짜(YYYY-MM-DD)를 상한으로,
  // flightDate 가 그 이하면(= 오늘~D+leadDays, 과거 포함) 미확정 경고. day 오버플로는 Date 가 정규화.
  const limit = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + leadDays
  );
  const pad = (n: number) => String(n).padStart(2, "0");
  const limitStr = `${limit.getFullYear()}-${pad(limit.getMonth() + 1)}-${pad(limit.getDate())}`;
  return schedule.flightDate <= limitStr;
}

export function computeDelay(
  planned: string | undefined | null,
  actual: string | undefined | null
): number | null {
  if (!planned || !actual) return null;
  const p = planned.split(":");
  const a = actual.split(":");
  if (p.length < 2 || a.length < 2) return null;
  const ph = Number(p[0]);
  const pm = Number(p[1]);
  const ah = Number(a[0]);
  const am = Number(a[1]);
  if ([ph, pm, ah, am].some((v) => !Number.isFinite(v))) return null;
  let diff = ah * 60 + am - (ph * 60 + pm);
  if (diff > 12 * 60) diff -= 24 * 60;
  else if (diff < -12 * 60) diff += 24 * 60;
  return diff;
}
