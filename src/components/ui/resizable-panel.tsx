"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { GripVertical } from "lucide-react";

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
}: ResizablePanelProps) {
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

  return (
    <div
      ref={containerRef}
      className={cn("flex h-full w-full relative", className)}
    >
      {/* Left Panel */}
      <div style={{ width: `${leftWidth}%` }} className="overflow-hidden">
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
      >
        {rightPanel}
      </div>
    </div>
  );
}
