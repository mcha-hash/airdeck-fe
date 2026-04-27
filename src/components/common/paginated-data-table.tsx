"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTable, ColumnDef } from "@/components/common/data-table";

interface PaginatedDataTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnDef<T>[];
  selectedId: string | null;
  onRowClick: (item: T) => void;
  pageSize?: number;
}

export function PaginatedDataTable<T extends { id: string }>({
  data,
  columns,
  selectedId,
  onRowClick,
  pageSize = 20,
}: PaginatedDataTableProps<T>) {
  const [page, setPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  React.useEffect(() => {
    setPage(1);
  }, [data.length]);

  const start = (page - 1) * pageSize;
  const pageRows = data.slice(start, start + pageSize);

  return (
    <div data-testid="paginated-data-table">
      <DataTable
        data={pageRows}
        columns={columns}
        selectedId={selectedId}
        onRowClick={onRowClick}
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
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
