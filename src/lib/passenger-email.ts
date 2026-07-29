/**
 * 승객 마스터 PK = 이메일 자연키(customer_passenger.email). BE 는 빈 값을 400 으로 거절하므로
 * 이메일이 없는 승객도 등록할 수 있도록, 미입력 시 표식 도메인의 합성 식별자를 발급해 PK 자리를 채운다.
 *
 * 합성 식별자는 실제 메일 발송에 쓰이지 않는다(명단 메일 수신자는 배정된 승무원).
 * 화면에는 노출하지 않으며, 표시 지점마다 displayPassengerEmail() 로 걸러낸다.
 */

const SYNTHETIC_DOMAIN = "airdeck.local";
const SYNTHETIC_PREFIX = "noemail-";
const SYNTHETIC_PATTERN = /^noemail-[0-9a-f-]+@airdeck\.local$/i;

/** 이메일 미입력 승객용 합성 식별자 발급 (PK 자리 채움) */
export function synthesizePassengerEmail(): string {
  return `${SYNTHETIC_PREFIX}${crypto.randomUUID()}@${SYNTHETIC_DOMAIN}`;
}

/** 합성 식별자 여부 판별 */
export function isSyntheticPassengerEmail(
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  return SYNTHETIC_PATTERN.test(email.trim());
}

/** 화면 표시용 이메일 — 합성 식별자는 빈 문자열로 감춘다. */
export function displayPassengerEmail(
  email: string | null | undefined,
): string {
  if (!email || isSyntheticPassengerEmail(email)) return "";
  return email;
}
