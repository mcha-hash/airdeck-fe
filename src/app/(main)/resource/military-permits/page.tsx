"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { MilitaryPermitsListPanel } from "@/components/resource/military-permits/military-permits-list-panel";
import { MilitaryPermitsDetailPanel } from "@/components/resource/military-permits/military-permits-detail-panel";
import type { MilitaryPermitFilterValues } from "@/components/resource/military-permits/military-permits-filters";
import {
  useMilitaryPermitList,
  useCreateMilitaryPermit,
  useUpdateMilitaryPermit,
  useDeleteMilitaryPermit,
  type MilitaryPermit,
  type MilitaryPermitRequest,
} from "@/services/military-permit";
import { useLanguage } from "@/components/layout/language-provider";

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

function MilitaryPermitsPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<MilitaryPermit | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);

  const listQuery = useMilitaryPermitList({
    keyword: keyword || undefined,
  });

  // 외부 진입 (?id=permitNo) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((p) => p.permitNo === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateMilitaryPermit();
  const updateMutation = useUpdateMilitaryPermit();
  const deleteMutation = useDeleteMilitaryPermit();

  // status 는 BE params 미지원 → 클라이언트 필터링
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    if (!status) return raw;
    return raw.filter((p) => (p.status ?? "").toUpperCase() === status);
  }, [listQuery.data, status]);

  const handleFilter = (filters: MilitaryPermitFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
  };

  const handleSave = async (request: MilitaryPermitRequest, permitNo?: string) => {
    try {
      if (permitNo) {
        const updated = await updateMutation.mutateAsync({ permitNo, body: request });
        setSelectedItem(updated);
        toast.success(
          t({ ko: "군 허가 정보가 저장되었습니다.", en: "Military permit saved successfully." })
        );
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(
          t({ ko: "군 허가가 등록되었습니다.", en: "Military permit registered successfully." })
        );
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (permitNo: string) => {
    try {
      await deleteMutation.mutateAsync(permitNo);
      if (selectedItem?.permitNo === permitNo) setSelectedItem(null);
      toast.success(
        t({ ko: "군 허가가 삭제되었습니다.", en: "Military permit deleted successfully." })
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
          <MilitaryPermitsListPanel
            permits={items}
            selectedId={selectedItem?.permitNo ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={(p) => {
              setSelectedItem(p);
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
            <MilitaryPermitsDetailPanel
              permit={isCreating ? null : selectedItem}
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
                  {t({ ko: "선택된 군 허가 없음", en: "No Permit Selected" })}
                </p>
                <p className="text-xs mb-4">
                  {t({
                    ko: "목록에서 군 허가를 선택하여 상세를 확인하세요",
                    en: "Select a permit from the list to view details",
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
                  {t({ ko: "새 군 허가 등록", en: "Create New Permit" })}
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
export default function MilitaryPermitsPage() {
  return (
    <React.Suspense>
      <MilitaryPermitsPageInner />
    </React.Suspense>
  );
}
