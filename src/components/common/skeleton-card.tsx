"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";

interface SkeletonCardProps {
  count?: number;
  lines?: number;
}

export function SkeletonCard({ count = 3, lines = 3 }: SkeletonCardProps) {
  return (
    <div className="space-y-2" data-testid="skeleton-card">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="p-4 space-y-3 animate-pulse">
          <div className="h-4 bg-muted rounded w-1/3" />
          {Array.from({ length: lines }).map((__, j) => (
            <div
              key={j}
              className="h-3 bg-muted rounded"
              style={{ width: `${90 - j * 15}%` }}
            />
          ))}
        </Card>
      ))}
    </div>
  );
}
