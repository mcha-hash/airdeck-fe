"use client";

import * as React from "react";

import { SkeletonCard } from "@/components/common/skeleton-card";

// 라우트 전환(loading.tsx) 시 "클릭 즉시" 노출되는 페이지 골격 스켈레톤.
// 기존 SkeletonCard/SkeletonTable 과 동일하게 bg-muted + animate-pulse 톤을 사용해
// 청크 로드 후 실제 패널 스켈레톤으로 자연스럽게 이어진다.

// 콘텐츠 영역 list-detail 스켈레톤.
// 레이아웃(resource/setting)이 PageHeader·서브내비를 이미 그리는 도메인의 children 자리에 사용.
export function ListDetailSkeleton() {
  return (
    <div className="flex h-full w-full gap-4 overflow-hidden p-4">
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-9 w-48 animate-pulse rounded bg-muted" />
          <div className="h-9 w-28 animate-pulse rounded bg-muted" />
        </div>
        <SkeletonCard count={6} />
      </div>
      {/* 우측 디테일 패널 자리 — 데스크톱에서만 placeholder 표시 */}
      <div className="hidden w-[38%] rounded-xl border bg-muted/10 md:block" />
    </div>
  );
}

// 리스트 패널 단독 스켈레톤.
// documentation 레이아웃처럼 leftPanel(children)만 교체되는 도메인의 children 자리에 사용.
export function ListSkeleton() {
  return (
    <div className="h-full w-full space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div className="h-9 w-40 animate-pulse rounded bg-muted" />
        <div className="h-9 w-24 animate-pulse rounded bg-muted" />
      </div>
      <SkeletonCard count={6} />
    </div>
  );
}

// 자체 PageHeader 를 그리는 최상위 페이지(schedule·dashboard 등)용.
// (main) 레이아웃의 children 자리에 사용 — 헤더 스켈레톤까지 포함한다.
export function PageSkeleton() {
  return (
    <div className="flex h-full w-full flex-col gap-4 overflow-hidden">
      <div className="hidden space-y-4 md:block">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-7 w-56 animate-pulse rounded bg-muted" />
            <div className="h-4 w-80 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-9 w-28 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-px w-full bg-border" />
      </div>
      <div className="min-h-0 flex-1">
        <ListDetailSkeleton />
      </div>
    </div>
  );
}
