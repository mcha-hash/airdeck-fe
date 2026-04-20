# services/ 디렉터리 규칙

> 참조: [docs/100-backend-sync.md](../../docs/100-backend-sync.md) 0.8 항목
> 참조: [docs/4-project-structure.md](../../docs/4-project-structure.md) 6장

## 파일 구성

```
src/services/
├── <domain>.ts            # 쿼리/뮤테이션 함수 + 키 팩토리
└── __test__/
    └── <domain>.test.ts
```

- 도메인당 단일 파일. 네이밍은 **단수형**(예: `aircraft.ts`, `reservation.ts`).
- 파일 내부에는 다음 3가지만 둔다.
  1. **Key Factory** — React Query 캐시 키 중앙화
  2. **Service Functions** — `apiClient` 를 호출하는 순수 함수
  3. **Query/Mutation Hooks** — `useQuery`, `useMutation` 래퍼
- 컴포넌트는 반드시 훅을 통해서만 서비스 레이어에 접근. `apiClient` 직접 호출 금지.

## 키 팩토리 컨벤션

```typescript
// src/services/aircraft.ts
import { apiClient } from "@/lib/api/client";

export const aircraftKeys = {
  all: ["aircraft"] as const,
  lists: () => [...aircraftKeys.all, "list"] as const,
  list: (params: AircraftListParams) => [...aircraftKeys.lists(), params] as const,
  details: () => [...aircraftKeys.all, "detail"] as const,
  detail: (id: string) => [...aircraftKeys.details(), id] as const,
};
```

**규칙**

| 레벨 | 키 | 용도 |
| --- | --- | --- |
| Root | `[domain]` | 전체 도메인 invalidate (예: `aircraftKeys.all`) |
| List root | `[domain, "list"]` | 모든 목록 쿼리 invalidate |
| List | `[domain, "list", params]` | 특정 필터 조합 쿼리 |
| Detail root | `[domain, "detail"]` | 모든 상세 쿼리 invalidate |
| Detail | `[domain, "detail", id]` | 특정 엔터티 상세 |
| 서브리소스 | `[domain, "detail", id, "<sub>"]` | 예: `["reservation", "detail", id, "schedules"]` |

- 키의 첫 요소는 도메인 문자열 고정.
- 파라미터는 **객체 그대로** 넣어 TanStack Query 가 structural sharing 으로 매칭하게 한다.
- `as const` 로 readonly tuple 고정 — 타입 추론 유지.

## 서비스 파일 템플릿

```typescript
// src/services/aircraft.ts
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { UnwrappedPage } from "@/lib/api/types";

export interface AircraftListParams {
  page?: number;
  size?: number;
  sort?: string;
  keyword?: string;
}

export const aircraftKeys = {
  all: ["aircraft"] as const,
  lists: () => [...aircraftKeys.all, "list"] as const,
  list: (params: AircraftListParams) => [...aircraftKeys.lists(), params] as const,
  details: () => [...aircraftKeys.all, "detail"] as const,
  detail: (id: string) => [...aircraftKeys.details(), id] as const,
};

// ---- service functions ----
async function fetchAircraftList(params: AircraftListParams) {
  return apiClient.getPage<Aircraft>("/resource/fleet", { query: params });
}

async function fetchAircraftDetail(id: string) {
  return apiClient.get<Aircraft>(`/resource/fleet/${id}`);
}

// ---- hooks ----
export function useAircraftList(params: AircraftListParams) {
  return useQuery<UnwrappedPage<Aircraft>>({
    queryKey: aircraftKeys.list(params),
    queryFn: () => fetchAircraftList(params),
  });
}

export function useAircraftDetail(id: string) {
  return useQuery({
    queryKey: aircraftKeys.detail(id),
    queryFn: () => fetchAircraftDetail(id),
    enabled: Boolean(id),
  });
}

export function useCreateAircraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AircraftCreateInput) =>
      apiClient.post<Aircraft>("/resource/fleet", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
    },
  });
}
```

## invalidate 전략

- 생성/수정/삭제 mutation 은 **가장 좁은 범위** 키로 `invalidateQueries` 호출.
- 상세 수정: `aircraftKeys.detail(id)` + `aircraftKeys.lists()` 둘 다 invalidate.
- 목록에만 영향 있는 변경(삭제 등): `aircraftKeys.lists()` 만.
- 도메인 간 의존성 있는 케이스(예: 스케줄 생성이 예약 캐시 영향)는 **명시적**으로 두 키 모두 invalidate — 암묵적 결합 금지.

## 테스트 위치

- `src/services/__test__/<domain>.test.ts`
- 단위 테스트는 `apiClient` 를 mock 하여 키 팩토리 ↔ 응답 매핑 검증.
- 훅 레벨 테스트는 `QueryClientProvider` 로 감싸 `renderHook` 사용.
