"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { FleetListPanel } from "@/components/resource/fleet/fleet-list-panel";
import { FleetDetailPanel } from "@/components/resource/fleet/fleet-detail-panel";
import type { FleetFilterValues } from "@/components/resource/fleet/fleet-filters";
import {
  useAircraftList,
  useCreateAircraft,
  useUpdateAircraft,
  useDeleteAircraft,
  type Aircraft,
  type AircraftRequest,
} from "@/services/aircraft";
import { useLanguage } from "@/components/layout/language-provider";

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

function FleetPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Aircraft | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [aircraftType, setAircraftType] = React.useState<string | undefined>(undefined);

  const listQuery = useAircraftList({
    keyword: keyword || undefined,
  });

  // 외부 진입 (?id=registrationNo) 시 목록 로드 후 자동 선택.
  // 동일 id 에 대해 1회만 적용 — 사용자가 그 후 다른 기체를 클릭하거나
  // listQuery 가 refetch 되어도 effect 가 selectedItem 을 덮어쓰지 않도록 ref 로 추적.
  const appliedExternalIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const id = searchParams.get("id");
    if (!id) {
      appliedExternalIdRef.current = null;
      return;
    }
    if (appliedExternalIdRef.current === id) return;
    const data = listQuery.data;
    if (!data) return; // 데이터 로드 대기
    const match = data.find((a) => a.registrationNo === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateAircraft();
  const updateMutation = useUpdateAircraft();
  const deleteMutation = useDeleteAircraft();

  // AircraftListParams 는 keyword 만 BE 지원 — status/aircraftType 는 클라이언트 useMemo 필터링.
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    return raw.filter((a) => {
      if (status && (a.status ?? "").toUpperCase() !== status) return false;
      if (aircraftType && (a.aircraftType ?? "").toUpperCase() !== aircraftType) return false;
      return true;
    });
  }, [listQuery.data, status, aircraftType]);

  const handleFilter = (filters: FleetFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
    setAircraftType(normalizeSelect(filters.aircraftType));
  };

  const handleSelectItem = (item: Aircraft) => {
    setSelectedItem(item);
    setIsCreating(false);
  };

  const handleCreate = () => {
    setSelectedItem(null);
    setIsCreating(true);
  };

  const handleCloseDetail = () => {
    setIsCreating(false);
    setSelectedItem(null);
  };

  const handleSave = async (request: AircraftRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success(t({ ko: "기체 정보가 저장되었습니다.", en: "Aircraft info saved successfully." }));
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(t({ ko: "기체가 등록되었습니다.", en: "Aircraft registered successfully." }));
      }
    } catch {
      // apiClient 가 이미 토스트 표시
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.registrationNo === id) {
        setSelectedItem(null);
      }
      toast.success(t({ ko: "기체가 삭제되었습니다.", en: "Aircraft deleted successfully." }));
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
          <FleetListPanel
            aircrafts={items}
            selectedId={selectedItem?.registrationNo ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={handleSelectItem}
            onCreate={handleCreate}
            isLoading={listQuery.isPending}
            isError={listQuery.isError}
            onRetry={() => listQuery.refetch()}
          />
        }
        rightPanel={
          selectedItem || isCreating ? (
            <FleetDetailPanel
              aircraft={isCreating ? null : selectedItem}
              onClose={handleCloseDetail}
              onSave={handleSave}
              onDelete={handleDelete}
              isSaving={createMutation.isPending || updateMutation.isPending}
              isDeleting={deleteMutation.isPending}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
              <div className="text-center text-muted-foreground">
                <p className="text-sm font-medium mb-2">{t({ ko: "선택된 기체 없음", en: "No Aircraft Selected" })}</p>
                <p className="text-xs mb-4">
                  {t({ ko: "목록에서 기체를 선택하여 상세를 확인하세요", en: "Select an aircraft from the list to view details" })}
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  {t({ ko: "새 기체 등록", en: "Create New Aircraft" })}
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
export default function FleetPage() {
  return (
    <React.Suspense>
      <FleetPageInner />
    </React.Suspense>
  );
}
