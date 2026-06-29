"use client";

import * as React from "react";

export interface ColumnDef<T> {
  header: string;
  accessorKey?: keyof T & string;
  cell?: (item: T) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnDef<T>[];
  selectedId: string | null;
  onRowClick: (item: T) => void;
  mobileCards?: boolean;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  selectedId,
  onRowClick,
  mobileCards = false,
}: DataTableProps<T>) {
  const tableEl = (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.header}
                  className={`px-3 py-2 text-center font-semibold text-muted-foreground ${
                    col.headerClassName || ""
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr
                key={item.id}
                className={`border-b cursor-pointer transition-colors ${
                  selectedId === item.id
                    ? "bg-primary/15 dark:bg-primary/30 border-primary/40 dark:border-primary/50 font-medium"
                    : "border-border hover:bg-muted/50 dark:hover:bg-muted/70"
                }`}
                onClick={() => onRowClick(item)}
              >
                {columns.map((col) => (
                  <td
                    key={`${item.id}-${col.header}`}
                    className={`px-3 py-2 text-center align-middle ${col.cellClassName || ""}`}
                  >
                    {col.cell
                      ? col.cell(item)
                      : col.accessorKey
                      ? String(item[col.accessorKey] ?? "-")
                      : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  if (!mobileCards) {
    return tableEl;
  }

  return (
    <>
      {/* 모바일: 카드 목록 (md 미만) */}
      <div className="md:hidden space-y-2">
        {data.map((item) => (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => onRowClick(item)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onRowClick(item);
              }
            }}
            className={`rounded-lg border p-3 cursor-pointer transition-colors ${
              selectedId === item.id
                ? "border-primary/40 dark:border-primary/50 bg-primary/15 dark:bg-primary/30 font-medium"
                : "border-border bg-card hover:bg-muted/50 dark:hover:bg-muted/70"
            }`}
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              {columns.map((col) => (
                <React.Fragment key={col.header}>
                  <dt className="text-xs text-muted-foreground self-start pt-0.5 whitespace-nowrap">
                    {col.header}
                  </dt>
                  <dd className="text-sm min-w-0">
                    {col.cell
                      ? col.cell(item)
                      : col.accessorKey
                      ? String(item[col.accessorKey] ?? "-")
                      : null}
                  </dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
        ))}
      </div>

      {/* 데스크톱: 기존 테이블 (md 이상) */}
      <div className="hidden md:block">{tableEl}</div>
    </>
  );
}
