"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { RouteSegmentDefaultListPanel } from "@/components/resource/fuel-defaults/route-segment-default-list-panel";
import { RouteSegmentDefaultDetailPanel } from "@/components/resource/fuel-defaults/route-segment-default-detail-panel";
import type { RouteSegmentDefaultFilterValues } from "@/components/resource/fuel-defaults/route-segment-default-filters";
import {
  useRouteSegmentDefaultList,
  useCreateRouteSegmentDefault,
  useUpdateRouteSegmentDefault,
  useDeleteRouteSegmentDefault,
  type RouteSegmentDefaultResponse,
  type RouteSegmentDefaultRequest,
} from "@/services/route-segment-default";
import { useLanguage } from "@/components/layout/language-provider";

function FuelDefaultsPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] =
    React.useState<RouteSegmentDefaultResponse | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");

  const listQuery = useRouteSegmentDefaultList();

  // 외부 진입 (?id=uuid) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((v) => v.id === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateRouteSegmentDefault();
  const updateMutation = useUpdateRouteSegmentDefault();
  const deleteMutation = useDeleteRouteSegmentDefault();

  // reactCompiler 가 메모이제이션을 자동 처리하므로 useMemo 없이 인라인 계산.
  const rawItems = listQuery.data ?? [];
  const kw = keyword.trim().toLowerCase();
  const items = !kw
    ? rawItems
    : rawItems.filter((v) => {
        const dep = (v.departureHeliportCode ?? "").toLowerCase();
        const arr = (v.arrivalHeliportCode ?? "").toLowerCase();
        const rem = (v.remark ?? "").toLowerCase();
        return dep.includes(kw) || arr.includes(kw) || rem.includes(kw);
      });

  const handleFilter = (filters: RouteSegmentDefaultFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
  };

  const handleSave = async (
    request: RouteSegmentDefaultRequest,
    isNew: boolean,
  ) => {
    try {
      if (!isNew && selectedItem?.id) {
        const updated = await updateMutation.mutateAsync({
          id: selectedItem.id,
          body: request,
        });
        setSelectedItem(updated);
        toast.success(
          t({
            ko: "연료 기본값이 저장되었습니다.",
            en: "Fuel default saved successfully.",
          }),
        );
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(
          t({
            ko: "연료 기본값이 등록되었습니다.",
            en: "Fuel default registered successfully.",
          }),
        );
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success(
        t({
          ko: "연료 기본값이 삭제되었습니다.",
          en: "Fuel default deleted successfully.",
        }),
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
          <RouteSegmentDefaultListPanel
            items={items}
            selectedId={selectedItem?.id ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={(v) => {
              setSelectedItem(v);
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
            <RouteSegmentDefaultDetailPanel
              item={isCreating ? null : selectedItem}
              onClose={() => {
                setIsCreating(false);
                setSelectedItem(null);
              }}
              onSave={handleSave}
              onDelete={handleDelete}
              isSaving={createMutation.isPending || updateMutation.isPending}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  {t({
                    ko: "선택된 연료 기본값 없음",
                    en: "No Fuel Default Selected",
                  })}
                </p>
                <p className="text-xs mb-4">
                  {t({
                    ko: "목록에서 항목을 선택하여 상세를 확인하세요",
                    en: "Select an item from the list to view details",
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
                  {t({ ko: "새 연료 기본값 등록", en: "Create New Fuel Default" })}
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
export default function FuelDefaultsPage() {
  return (
    <React.Suspense>
      <FuelDefaultsPageInner />
    </React.Suspense>
  );
}
