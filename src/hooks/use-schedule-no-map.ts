"use client";
import * as React from "react";
import { useScheduleList } from "@/services/schedule";

// scheduleId(UUID) → scheduleNo lookup map.
// react-query 캐시 공유로 추가 fetch 없음.
export function useScheduleNoMap() {
  const query = useScheduleList({});
  const map = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const s of query.data ?? []) {
      if (s.id && s.scheduleNo) m.set(s.id, s.scheduleNo);
    }
    return m;
  }, [query.data]);
  return {
    map,
    lookup: (id: string | undefined | null): string =>
      id ? (map.get(id) ?? id.slice(0, 8)) : "-",
    isPending: query.isPending,
  };
}
