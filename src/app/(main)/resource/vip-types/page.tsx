"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { VipTypeListPanel } from "@/components/resource/vip-types/vip-type-list-panel";
import { VipTypeDetailPanel } from "@/components/resource/vip-types/vip-type-detail-panel";
import type { VipTypeFilterValues } from "@/components/resource/vip-types/vip-type-filters";
import {
  useVipTypeList,
  useCreateVipType,
  useUpdateVipType,
  useDeleteVipType,
  type VipTypeResponse,
  type VipTypeRequest,
} from "@/services/vip-type";
import { useLanguage } from "@/components/layout/language-provider";

function VipTypesPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<VipTypeResponse | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");

  const listQuery = useVipTypeList();

  // 외부 진입 (?id=code) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((v) => v.code === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateVipType();
  const updateMutation = useUpdateVipType();
  const deleteMutation = useDeleteVipType();

  const rawItems = listQuery.data ?? [];
  const items = React.useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return rawItems;
    return rawItems.filter((v) => {
      const code = (v.code ?? "").toLowerCase();
      const name = (v.name ?? "").toLowerCase();
      return code.includes(kw) || name.includes(kw);
    });
  }, [rawItems, keyword]);

  const handleFilter = (filters: VipTypeFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
  };

  const handleSave = async (request: VipTypeRequest, isNew: boolean) => {
    try {
      if (!isNew && selectedItem?.code) {
        const updated = await updateMutation.mutateAsync({ code: selectedItem.code, body: request });
        setSelectedItem(updated);
        toast.success(
          t({ ko: "VIP 유형이 저장되었습니다.", en: "VIP type saved successfully." })
        );
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(
          t({ ko: "VIP 유형이 등록되었습니다.", en: "VIP type registered successfully." })
        );
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await deleteMutation.mutateAsync(code);
      if (selectedItem?.code === code) setSelectedItem(null);
      toast.success(
        t({ ko: "VIP 유형이 삭제되었습니다.", en: "VIP type deleted successfully." })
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
          <VipTypeListPanel
            vipTypes={items}
            selectedCode={selectedItem?.code ?? null}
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
            <VipTypeDetailPanel
              vipType={isCreating ? null : selectedItem}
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
                  {t({ ko: "선택된 VIP 유형 없음", en: "No VIP Type Selected" })}
                </p>
                <p className="text-xs mb-4">
                  {t({
                    ko: "목록에서 VIP 유형을 선택하여 상세를 확인하세요",
                    en: "Select a VIP type from the list to view details",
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
                  {t({ ko: "새 VIP 유형 등록", en: "Create New VIP Type" })}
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
export default function VipTypesPage() {
  return (
    <React.Suspense>
      <VipTypesPageInner />
    </React.Suspense>
  );
}
