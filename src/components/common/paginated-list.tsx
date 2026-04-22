"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginatedListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  pageSize?: number;
  emptyMessage?: React.ReactNode;
  className?: string;
}

export function PaginatedList<T>({
  items,
  renderItem,
  pageSize = 20,
  emptyMessage,
  className,
}: PaginatedListProps<T>) {
  const [page, setPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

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
          >
            <ChevronLeft className="h-4 w-4" />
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
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
