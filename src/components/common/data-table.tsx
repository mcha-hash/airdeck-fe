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
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  selectedId,
  onRowClick,
}: DataTableProps<T>) {
  return (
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
}
