"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";

interface PaginatedListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  pageSize?: number;
  emptyMessage?: React.ReactNode;
  className?: string;
  /**
   * 선택 항목이 있는 페이지로 자동 점프. 두 prop 이 모두 제공돼야 동작.
   * 외부에서 (e.g. ?id=... 진입) 항목 선택 시 list 가 1페이지에 머물지 않도록.
   */
  selectedKey?: string | null;
  getKey?: (item: T) => string | undefined;
}

export function PaginatedList<T>({
  items,
  renderItem,
  pageSize = 20,
  emptyMessage,
  className,
  selectedKey,
  getKey,
}: PaginatedListProps<T>) {
  const { t } = useLanguage();
  const [page, setPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // 선택된 항목이 있고 해당 항목이 items 안에 있으면, 그 항목이 위치한 페이지로 점프.
  // PaginatedDataTable 과 동일 정책 (호출부에서 selectedKey + getKey 둘 다 제공한 경우만).
  React.useEffect(() => {
    if (!selectedKey || !getKey) return;
    const idx = items.findIndex((it) => getKey(it) === selectedKey);
    if (idx >= 0) {
      setPage(Math.floor(idx / pageSize) + 1);
    }
  }, [selectedKey, items, pageSize, getKey]);

  if (items.length === 0) {
    return emptyMessage ? <>{emptyMessage}</> : null;
  }

  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return (
    <div className={className} data-testid="paginated-list">
      <div className="space-y-2">
        {pageItems.map((item, idx) => (
          <React.Fragment key={start + idx}>
            {renderItem(item, start + idx)}
          </React.Fragment>
        ))}
      </div>
      {totalPages > 1 && (
        <div
          className="flex items-center justify-center gap-2 pt-3"
          data-testid="paginated-list-pager"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            data-testid="paginated-list-prev"
            aria-label={t({ ko: "이전 페이지", en: "Previous page" })}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span
            className="text-xs text-muted-foreground min-w-[60px] text-center"
            data-testid="paginated-list-status"
          >
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            data-testid="paginated-list-next"
            aria-label={t({ ko: "다음 페이지", en: "Next page" })}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
