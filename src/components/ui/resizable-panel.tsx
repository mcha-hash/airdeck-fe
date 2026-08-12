"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { GripVertical } from "lucide-react";
import { useIsMobileView } from "@/hooks/use-mobile";

interface ResizablePanelProps {
  leftPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  leftPanelWidth?: number;
  onResize?: (width: number) => void;
  minWidth?: number;
  maxWidth?: number;
  /** 우측 패널이 더는 줄어들지 않는 픽셀 최소폭. 좁은 뷰포트에서 우측 콘텐츠 깨짐 방지. */
  rightMinWidthPx?: number;
  className?: string;
  /**
   * 모바일(<768px) opt-in 단일패널 전환.
   * 지정 시 isMobileView===true 에서 해당 패널만 full-width 렌더.
   * 미지정(기본) 시 모바일에서도 기존 2분할 동작 유지(회귀 0).
   */
  mobileShow?: "left" | "right";
}

export function ResizablePanel({
  leftPanel,
  rightPanel,
  leftPanelWidth: controlledWidth,
  onResize,
  minWidth = 30,
  maxWidth = 70,
  rightMinWidthPx,
  className,
  mobileShow,
}: ResizablePanelProps) {
  const isMobileView = useIsMobileView();
  const [internalWidth, setInternalWidth] = React.useState(
    controlledWidth || 50
  );
  const [isDragging, setIsDragging] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Use controlled width if provided, otherwise use internal state
  const leftWidth =
    controlledWidth !== undefined ? controlledWidth : internalWidth;

  const handleMouseDown = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleMouseMove = React.useCallback(
    (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const container = containerRef.current;
      const rect = container.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const percentage = (offsetX / rect.width) * 100;

      // Clamp between min and max
      const clampedPercentage = Math.min(
        Math.max(percentage, minWidth),
        maxWidth
      );

      if (onResize) {
        onResize(clampedPercentage);
      } else {
        setInternalWidth(clampedPercentage);
      }
    },
    [isDragging, minWidth, maxWidth, onResize]
  );

  const handleMouseUp = React.useCallback(() => {
    setIsDragging(false);
  }, []);

  React.useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // 모바일 단일패널 렌더 (opt-in: mobileShow 지정 && 실제 모바일 뷰포트)
  // isMobileView===undefined(SSR/초기) 는 데스크톱 경로로 낙하 → hydration mismatch 방지
  if (isMobileView === true && mobileShow) {
    return (
      <div className={cn("relative w-full h-full min-h-0", className)}>
        {leftPanel}
        {mobileShow === "right" && (
          <div className="absolute inset-0 z-20 bg-background animate-in slide-in-from-right-8 duration-300 motion-reduce:animate-none">
            {rightPanel}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("flex h-full w-full relative", className)}
    >
      {/* Left Panel */}
      {/* data-demo-region 은 시연 흐름 바(Shift+D)가 이 영역을 지목할 때만 쓰인다.
          동작·스타일에는 영향이 없다. */}
      <div
        style={{ width: `${leftWidth}%` }}
        className="overflow-hidden"
        data-demo-region="panel-left"
      >
        {leftPanel}
      </div>

      {/* Resize Handle */}
      <div
        onMouseDown={handleMouseDown}
        className={cn(
          "w-1 hover:w-1.5 bg-border hover:bg-primary/50 cursor-col-resize transition-all relative group shrink-0",
          isDragging && "bg-primary w-1.5"
        )}
      >
        <div className="absolute inset-y-0 -left-1 -right-1 flex items-center justify-center">
          <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-background border border-border rounded-sm p-0.5 shadow-sm">
            <GripVertical className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div
        style={{ width: `${100 - leftWidth}%`, minWidth: rightMinWidthPx }}
        className="overflow-hidden"
        data-demo-region="panel-right"
      >
        {rightPanel}
      </div>
    </div>
  );
}
