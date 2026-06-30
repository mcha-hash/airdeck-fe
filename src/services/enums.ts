import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type EnumCatalogEntry = components["schemas"]["EnumCatalogEntry"];
// GET /enums 응답: { [enumName]: { dto, options:[code...] } }
export type EnumCatalog = Record<string, EnumCatalogEntry>;

const BASE = "/api/v1/enums";

export const enumKeys = {
  all: ["enums"] as const,
  catalog: () => [...enumKeys.all, "catalog"] as const,
};

export async function fetchEnums(): Promise<EnumCatalog> {
  return apiClient.get<EnumCatalog>(BASE);
}

// 정적 카탈로그 — BE 권장대로 부팅 시 1회 호출 + 무한 캐시.
export function useEnumCatalog() {
  return useQuery<EnumCatalog>({
    queryKey: enumKeys.catalog(),
    queryFn: fetchEnums,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** 단일 enum 의 code 목록. 미로딩/미등록 시 빈 배열. */
export function useEnumOptions(name: string): string[] {
  const { data } = useEnumCatalog();
  return data?.[name]?.options ?? [];
}
