"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { PassengersListPanel } from "@/components/resource/passengers/passengers-list-panel";
import { PassengersDetailPanel } from "@/components/resource/passengers/passengers-detail-panel";
import type { PassengerFilterValues } from "@/components/resource/passengers/passengers-filters";
import {
  usePassengerList,
  useCreatePassenger,
  useUpdatePassenger,
  useDeletePassenger,
  type Passenger,
  type PassengerRequest,
} from "@/services/passenger";
import { useCompanyList } from "@/services/company";
import { useLanguage } from "@/components/layout/language-provider";

function PassengersPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Passenger | null>(
    null
  );
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [companyName, setCompanyName] = React.useState<string | undefined>(
    undefined
  );

  const listQuery = usePassengerList({
    keyword: keyword || undefined,
    status,
  });
  const companyQuery = useCompanyList({});

  // 외부 진입 (?id=passengerId) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((p) => p.id === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  // companyId(=businessNo) → companyName 역색인. card/list 에서 회사명 표시 + 필터 매칭에 재사용.
  const companyMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of companyQuery.data ?? []) {
      if (c.businessNo && c.companyName) map[c.businessNo] = c.companyName;
    }
    return map;
  }, [companyQuery.data]);

  const companyOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const c of companyQuery.data ?? []) {
      if (c.companyName) set.add(c.companyName);
    }
    return Array.from(set).sort();
  }, [companyQuery.data]);

  const createMutation = useCreatePassenger();
  const updateMutation = useUpdatePassenger();
  const deleteMutation = useDeletePassenger();

  // BE customer-passengers GET 은 query param 미지원 → 거래처 필터는 클라이언트 사이드.
  const items = React.useMemo(() => {
    const base = listQuery.data ?? [];
    if (!companyName) return base;
    return base.filter((p) => {
      const name = p.companyId ? companyMap[p.companyId] ?? "" : "";
      return name === companyName;
    });
  }, [listQuery.data, companyName, companyMap]);

  const handleFilter = (filters: PassengerFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(
      !filters.status || filters.status === "All" ? undefined : filters.status
    );
    setCompanyName(filters.companyName?.trim() || undefined);
  };

  const handleSave = async (request: PassengerRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success(t({ ko: "탑승객 정보가 저장되었습니다.", en: "Passenger info saved successfully." }));
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(t({ ko: "탑승객이 등록되었습니다.", en: "Passenger registered successfully." }));
      }
    } catch {
      // noop
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success(t({ ko: "탑승객이 삭제되었습니다.", en: "Passenger deleted successfully." }));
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
          <PassengersListPanel
            passengers={items}
            selectedId={selectedItem?.id ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            companyOptions={companyOptions}
            companyMap={companyMap}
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
            <PassengersDetailPanel
              passenger={isCreating ? null : selectedItem}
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
                  {t({ ko: "선택된 탑승객 없음", en: "No Passenger Selected" })}
                </p>
                <p className="text-xs mb-4">
                  {t({ ko: "목록에서 탑승객을 선택하여 상세를 확인하세요", en: "Select a passenger from the list to view details" })}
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
                  {t({ ko: "새 탑승객 등록", en: "Create New Passenger" })}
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
export default function PassengersPage() {
  return (
    <React.Suspense>
      <PassengersPageInner />
    </React.Suspense>
  );
}
