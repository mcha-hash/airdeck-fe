"use client";

import * as React from "react";

interface SkeletonTableProps {
  rows?: number;
  columns: number;
}

export function SkeletonTable({ rows = 5, columns }: SkeletonTableProps) {
  return (
    <div
      className="border border-border rounded-lg overflow-hidden animate-pulse"
      data-testid="skeleton-table"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              {Array.from({ length: columns }).map((_, i) => (
                <th key={i} className="px-3 py-2">
                  <div className="h-3 bg-muted rounded w-20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, r) => (
              <tr key={r} className="border-b border-border">
                {Array.from({ length: columns }).map((__, c) => (
                  <td key={c} className="px-3 py-3">
                    <div className="h-3 bg-muted rounded" />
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
