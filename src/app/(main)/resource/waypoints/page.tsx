"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { WaypointsListPanel } from "@/components/resource/waypoints/waypoints-list-panel";
import { WaypointsDetailPanel } from "@/components/resource/waypoints/waypoints-detail-panel";
import type { WaypointFilterValues } from "@/components/resource/waypoints/waypoints-filters";
import {
  useWaypointList,
  useCreateWaypoint,
  useUpdateWaypoint,
  useDeleteWaypoint,
  type Waypoint,
  type WaypointRequest,
} from "@/services/waypoint";
import { useLanguage } from "@/components/layout/language-provider";

function WaypointsPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Waypoint | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");

  // BE swagger 가 keyword 파라미터를 받지 않음 (`query?: never`) — 전체 목록을 받아
  // 클라이언트사이드에서 코드·이름 부분일치(대소문자 무시)로 필터링.
  const listQuery = useWaypointList({});

  // 외부 진입 (?id=waypointCode) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
  const appliedExternalIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const id = searchParams.get("id");
    if (!id) {
      appliedExternalIdRef.current = null;
      return;
    }
    if (appliedExternalIdRef.current === id) return;
    const data = listQuery.data;
    if (!data) return;
    const match = data.find((w) => w.waypointCode === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateWaypoint();
  const updateMutation = useUpdateWaypoint();
  const deleteMutation = useDeleteWaypoint();

  const rawItems = listQuery.data ?? [];
  const items = React.useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return rawItems;
    return rawItems.filter((w) => {
      const code = (w.waypointCode ?? "").toLowerCase();
      const name = (w.waypointName ?? "").toLowerCase();
      return code.includes(kw) || name.includes(kw);
    });
  }, [rawItems, keyword]);

  const handleFilter = (filters: WaypointFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
  };

  const handleSave = async (request: WaypointRequest, code?: string) => {
    try {
      if (code) {
        const updated = await updateMutation.mutateAsync({ code, body: request });
        setSelectedItem(updated);
        toast.success(
          t({ ko: "웨이포인트 정보가 저장되었습니다.", en: "Waypoint info saved successfully." })
        );
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(
          t({ ko: "웨이포인트가 등록되었습니다.", en: "Waypoint registered successfully." })
        );
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await deleteMutation.mutateAsync(code);
      if (selectedItem?.waypointCode === code) setSelectedItem(null);
      toast.success(
        t({ ko: "웨이포인트가 삭제되었습니다.", en: "Waypoint deleted successfully." })
      );
    } catch {
      // noop
    }
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <ResizablePanel
        leftPanelWidth={leftPanelWidth}
        onResize={setLeftPanelWidth}
        minWidth={30}
        maxWidth={70}
        mobileShow={selectedItem || isCreating ? "right" : "left"}
        leftPanel={
          <WaypointsListPanel
            waypoints={items}
            selectedId={selectedItem?.waypointCode ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={(w) => {
              setSelectedItem(w);
              setIsCreating(false);
            }}
            onCreate={() => {
              setSelectedItem(null);
              setIsCreating(true);
            }}
            isLoading={listQuery.isPending}
            isError={listQuery.isError}
            onRetry={() => listQuery.refetch()}
          />
        }
        rightPanel={
          selectedItem || isCreating ? (
            <WaypointsDetailPanel
              waypoint={isCreating ? null : selectedItem}
              onClose={() => {
                setIsCreating(false);
                setSelectedItem(null);
              }}
              onSave={handleSave}
              onDelete={handleDelete}
              isSaving={createMutation.isPending || updateMutation.isPending}
              isDeleting={deleteMutation.isPending}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  {t({ ko: "선택된 웨이포인트 없음", en: "No Waypoint Selected" })}
                </p>
                <p className="text-xs mb-4">
                  {t({
                    ko: "목록에서 웨이포인트를 선택하여 상세를 확인하세요",
                    en: "Select a waypoint from the list to view details",
                  })}
                </p>
                <Button
                  onClick={() => {
                    setSelectedItem(null);
                    setIsCreating(true);
                  }}
                  variant="outline"
                  size="sm"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {t({ ko: "새 웨이포인트 등록", en: "Create New Waypoint" })}
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}

// useSearchParams 가 prerender 시 CSR bailout — Suspense wrap 으로 정적 셸 분리.
export default function WaypointsPage() {
  return (
    <React.Suspense>
      <WaypointsPageInner />
    </React.Suspense>
  );
}
