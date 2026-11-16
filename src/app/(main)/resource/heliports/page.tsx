"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { HeliportsListPanel } from "@/components/resource/heliports/heliports-list-panel";
import { HeliportsDetailPanel } from "@/components/resource/heliports/heliports-detail-panel";
import type { HeliportFilterValues } from "@/components/resource/heliports/heliports-filters";
import {
  useHeliportList,
  useCreateHeliport,
  useUpdateHeliport,
  useDeleteHeliport,
  type Heliport,
  type HeliportRequest,
} from "@/services/heliport";
import { useLanguage } from "@/components/layout/language-provider";

function HeliportsPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Heliport | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [heliportType, setHeliportType] = React.useState<string | undefined>(undefined);

  const listQuery = useHeliportList({
    keyword: keyword || undefined,
    status,
  });

  // 외부 진입 (?id=heliportCode) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
  // heliportType 클라이언트 필터와 무관하게 raw 데이터 기준으로 매칭.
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
    const match = data.find((h) => h.heliportCode === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateHeliport();
  const updateMutation = useUpdateHeliport();
  const deleteMutation = useDeleteHeliport();

  // heliportType 는 BE param 미지원 → 클라이언트 useMemo 필터.
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    if (!heliportType) return raw;
    return raw.filter((h) => (h.heliportType ?? "").toUpperCase() === heliportType);
  }, [listQuery.data, heliportType]);

  const handleFilter = (filters: HeliportFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(
      !filters.status || filters.status === "All" ? undefined : filters.status
    );
    setHeliportType(
      !filters.heliportType || filters.heliportType === "All" ? undefined : filters.heliportType
    );
  };

  const handleSave = async (request: HeliportRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success(t({ ko: "헬기장 정보가 저장되었습니다.", en: "Heliport info saved successfully." }));
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(t({ ko: "헬기장이 등록되었습니다.", en: "Heliport registered successfully." }));
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success(t({ ko: "헬기장이 삭제되었습니다.", en: "Heliport deleted successfully." }));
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
        mobileShow={(selectedItem || isCreating) ? "right" : "left"}
        leftPanel={
          <HeliportsListPanel
            heliports={items}
            selectedId={selectedItem?.id ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={(h) => {
              setSelectedItem(h);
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
            <HeliportsDetailPanel
              heliport={isCreating ? null : selectedItem}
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
                <p className="text-sm font-medium mb-2">{t({ ko: "선택된 헬기장 없음", en: "No Heliport Selected" })}</p>
                <p className="text-xs mb-4">
                  {t({ ko: "목록에서 헬기장을 선택하여 상세를 확인하세요", en: "Select a heliport from the list to view details" })}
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
                  {t({ ko: "새 헬기장 등록", en: "Create New Heliport" })}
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
export default function HeliportsPage() {
  return (
    <React.Suspense>
      <HeliportsPageInner />
    </React.Suspense>
  );
}
