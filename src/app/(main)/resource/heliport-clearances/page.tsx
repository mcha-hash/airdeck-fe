"use client";

import * as React from "react";
import { useRouter } from "@/lib/navigation";
import {
  HeliportClearancesListPanel,
  type ClearanceRow,
  type ClearanceExpiryStatus,
} from "@/components/resource/heliport-clearances/heliport-clearances-list-panel";
import type { HeliportClearanceFilterValues } from "@/components/resource/heliport-clearances/heliport-clearances-filters";
import {
  useAllClearances,
  useHeliportList,
  type Clearance,
} from "@/services/heliport";

const EXPIRING_SOON_DAYS = 30;

// 만료일까지 남은 일수. 날짜 파싱 실패 또는 undefined 는 null (heliports-detail-panel 과 동일 로직).
function daysUntilExpiry(dateStr: string | undefined | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const ms = d.getTime() - Date.now();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

export default function HeliportClearancesPage() {
  const router = useRouter();
  const [keyword, setKeyword] = React.useState("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);

  const clearancesQuery = useAllClearances();
  const heliportsQuery = useHeliportList({});

  // heliportId(=heliportCode) → heliportName 조인.
  const heliportMap = new Map<string, string>();
  for (const h of heliportsQuery.data ?? []) {
    if (h.heliportCode) heliportMap.set(h.heliportCode, h.heliportName ?? h.heliportCode);
  }

  const rows: ClearanceRow[] = (clearancesQuery.data ?? [])
    .filter((c): c is Clearance & { id: string } => typeof c.id === "string")
    .map((c) => {
      const daysLeft = daysUntilExpiry(c.validTo);
      const expiryStatus: ClearanceExpiryStatus =
        daysLeft === null
          ? "UNKNOWN"
          : daysLeft < 0
          ? "EXPIRED"
          : daysLeft <= EXPIRING_SOON_DAYS
          ? "EXPIRING"
          : "VALID";
      return {
        ...c,
        id: c.id,
        heliportName: c.heliportId ? heliportMap.get(c.heliportId) : undefined,
        daysLeft,
        expiryStatus,
      };
    });

  // 검색(헬리포트/허가번호) + 만료 상태 필터, 만료일 가까운 순 정렬(미설정은 맨 뒤).
  const kw = keyword.trim().toLowerCase();
  const filteredRows = rows
    .filter((r) => {
      if (status && r.expiryStatus !== status) return false;
      if (!kw) return true;
      return (
        (r.heliportId ?? "").toLowerCase().includes(kw) ||
        (r.heliportName ?? "").toLowerCase().includes(kw) ||
        (r.clearanceNo ?? "").toLowerCase().includes(kw)
      );
    })
    .sort((a, b) => {
      if (a.daysLeft === null) return b.daysLeft === null ? 0 : 1;
      if (b.daysLeft === null) return -1;
      return a.daysLeft - b.daysLeft;
    });

  const handleFilter = (filters: HeliportClearanceFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
  };

  // 조회 전용 화면 — 행 클릭 시 헬리포트 상세로 이동(등록·수정·삭제는 헬리포트 상세의 허가 탭에서).
  const handleSelect = (row: ClearanceRow) => {
    if (!row.heliportId) return;
    router.push(`/resource/heliports?id=${encodeURIComponent(row.heliportId)}`);
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <HeliportClearancesListPanel
        rows={filteredRows}
        onFilter={handleFilter}
        onSelect={handleSelect}
        isLoading={clearancesQuery.isPending || heliportsQuery.isPending}
        isError={clearancesQuery.isError}
        onRetry={() => clearancesQuery.refetch()}
      />
    </div>
  );
}
