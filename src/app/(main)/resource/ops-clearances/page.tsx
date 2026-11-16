"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { OpsClearancesListPanel } from "@/components/resource/ops-clearances/ops-clearances-list-panel";
import { OpsClearancesDetailPanel } from "@/components/resource/ops-clearances/ops-clearances-detail-panel";
import type { OpsClearanceFilterValues } from "@/components/resource/ops-clearances/ops-clearances-filters";
import {
  useOpsClearanceList,
  useCreateOpsClearance,
  useUpdateOpsClearance,
  useDeleteOpsClearance,
  type OpsClearance,
  type OpsClearanceRequest,
} from "@/services/ops-clearance";
import { useScheduleList, formatScheduleLabel } from "@/services/schedule";
import { useLanguage } from "@/components/layout/language-provider";


function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

function OpsClearancesPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<OpsClearance | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);

  const listQuery = useOpsClearanceList({
    keyword: keyword || undefined,
  });

  const schedulesQuery = useScheduleList({});
  const scheduleMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of schedulesQuery.data ?? []) {
      if (s.id) {
        map[s.id] = formatScheduleLabel(s);
      }
    }
    return map;
  }, [schedulesQuery.data]);

  // 외부 진입 (?id=clearanceNo) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((c) => c.clearanceNo === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateOpsClearance();
  const updateMutation = useUpdateOpsClearance();
  const deleteMutation = useDeleteOpsClearance();

  // status 는 BE ListParams 미지원 → 클라이언트 useMemo 필터로 처리.
  // ?id= 자동선택은 listQuery.data(raw) 기준 유지.
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    if (!status) return raw;
    return raw.filter((c) => (c.status ?? "").toUpperCase() === status);
  }, [listQuery.data, status]);

  const handleFilter = (filters: OpsClearanceFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
  };

  const handleSave = async (request: OpsClearanceRequest, clearanceNo?: string) => {
    try {
      if (clearanceNo) {
        const updated = await updateMutation.mutateAsync({ clearanceNo, body: request });
        setSelectedItem(updated);
        toast.success(
          t({ ko: "운항 허가 정보가 저장되었습니다.", en: "Ops clearance saved successfully." })
        );
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(
          t({ ko: "운항 허가가 등록되었습니다.", en: "Ops clearance registered successfully." })
        );
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (clearanceNo: string) => {
    try {
      await deleteMutation.mutateAsync(clearanceNo);
      if (selectedItem?.clearanceNo === clearanceNo) setSelectedItem(null);
      toast.success(
        t({ ko: "운항 허가가 삭제되었습니다.", en: "Ops clearance deleted successfully." })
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
          <OpsClearancesListPanel
            clearances={items}
            scheduleMap={scheduleMap}
            selectedId={selectedItem?.clearanceNo ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={(c) => {
              setSelectedItem(c);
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
            <OpsClearancesDetailPanel
              clearance={isCreating ? null : selectedItem}
              onClose={() => {
                setIsCreating(false);
                setSelectedItem(null);
              }}
              onSave={handleSave}
              onDelete={handleDelete}
              isSaving={createMutation.isPending || updateMutation.isPending}
              isDeleting={deleteMutation.isPending}
              schedules={schedulesQuery.data ?? []}
              schedulesLoading={schedulesQuery.isPending}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">
                  {t({ ko: "선택된 운항 허가 없음", en: "No Clearance Selected" })}
                </p>
                <p className="text-xs mb-4">
                  {t({
                    ko: "목록에서 운항 허가를 선택하여 상세를 확인하세요",
                    en: "Select a clearance from the list to view details",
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
                  {t({ ko: "새 운항 허가 등록", en: "Create New Clearance" })}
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
export default function OpsClearancesPage() {
  return (
    <React.Suspense>
      <OpsClearancesPageInner />
    </React.Suspense>
  );
}
