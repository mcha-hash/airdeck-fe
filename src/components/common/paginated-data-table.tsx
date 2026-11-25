"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { useLanguage } from "@/components/layout/language-provider";

interface PaginatedDataTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnDef<T>[];
  selectedId: string | null;
  onRowClick: (item: T) => void;
  pageSize?: number;
  mobileCards?: boolean;
}

export function PaginatedDataTable<T extends { id: string }>({
  data,
  columns,
  selectedId,
  onRowClick,
  pageSize = 20,
  mobileCards,
}: PaginatedDataTableProps<T>) {
  const { t } = useLanguage();
  const [page, setPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // 데이터/선택 변경 시 페이지 동기화:
  //  - selectedId 가 있고 해당 행이 데이터에 있으면 그 행이 속한 페이지로 자동 점프
  //  - 그 외(미선택, 또는 selected 가 결과에 없음)에는 1페이지로 리셋
  React.useEffect(() => {
    if (selectedId) {
      const idx = data.findIndex((d) => d.id === selectedId);
      if (idx >= 0) {
        setPage(Math.floor(idx / pageSize) + 1);
        return;
      }
    }
    setPage(1);
  }, [selectedId, data, pageSize]);

  const start = (page - 1) * pageSize;
  const pageRows = data.slice(start, start + pageSize);

  return (
    <div data-testid="paginated-data-table">
      <DataTable
        data={pageRows}
        columns={columns}
        selectedId={selectedId}
        onRowClick={onRowClick}
        mobileCards={mobileCards}
      />
      {totalPages > 1 && (
        <div
          className="flex items-center justify-center gap-2 pt-3"
          data-testid="paginated-data-table-pager"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            data-testid="paginated-data-table-prev"
            aria-label={t("common.paginated-data-table.previousPage")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span
            className="text-xs text-muted-foreground min-w-[60px] text-center"
            data-testid="paginated-data-table-status"
          >
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            data-testid="paginated-data-table-next"
            aria-label={t("common.paginated-data-table.nextPage")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
