/**
 * API base URL 결정 — 단일 출처.
 *
 * 배포 환경(dev·ops)은 nginx 한 대가 `/`(FE)·`/api`(BE)·`/keycloak` 을 같은 출처로 서빙하는
 * same-origin 구조라, 브라우저에서는 자기 origin 이 곧 API base 다. 그래서 배포 이미지는
 * `NEXT_PUBLIC_API_BASE_URL` 을 **빌드타임에 박지 않는다** — 박으면 도메인마다 다른 이미지가 되어
 * "dev 에서 검증한 이미지를 ops 로 승격"이 불가능해진다(별도 빌드 = 다른 아티팩트).
 *
 * env 가 설정된 경우(로컬 dev 의 `.env.local` 프록시 등)에는 그 값이 우선한다.
 *
 * `client.ts` 가 아닌 별도 모듈인 이유: 다수의 테스트가 `jest.mock("@/lib/api/client")` 로
 * apiClient 만 부분 모킹하는데, 여기 두면 그 모킹에 영향받지 않는다.
 */
export function getBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (base) return base.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  throw new Error("NEXT_PUBLIC_API_BASE_URL 환경변수가 설정되지 않았습니다.");
}
