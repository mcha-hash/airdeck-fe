"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus } from "lucide-react";
import { ClientsListPanel } from "@/components/resource/clients/clients-list-panel";
import { ClientsDetailPanel } from "@/components/resource/clients/clients-detail-panel";
import type { ClientFilterValues } from "@/components/resource/clients/clients-filters";
import {
  useCompanyList,
  useCreateCompany,
  useUpdateCompany,
  useDeleteCompany,
  type Company,
  type CompanyRequest,
} from "@/services/company";
import { useLanguage } from "@/components/layout/language-provider";

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

function ClientsPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Company | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [category, setCategory] = React.useState<string | undefined>(undefined);

  const listQuery = useCompanyList({
    keyword: keyword || undefined,
    status,
  });

  // 외부 진입 (?id=companyId) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((c) => c.id === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateCompany();
  const updateMutation = useUpdateCompany();
  const deleteMutation = useDeleteCompany();

  // category 는 BE 미지원 — 클라이언트에서 useMemo 로 필터링
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    if (!category) return raw;
    return raw.filter(
      (c) => (c.category ?? "").toUpperCase() === category
    );
  }, [listQuery.data, category]);

  const handleFilter = (filters: ClientFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
    setCategory(normalizeSelect(filters.category));
  };

  const handleSave = async (request: CompanyRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success(t({ ko: "거래처 정보가 저장되었습니다.", en: "Client info saved successfully." }));
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success(t({ ko: "거래처가 등록되었습니다.", en: "Client registered successfully." }));
      }
    } catch {
      // noop
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success(t({ ko: "거래처가 삭제되었습니다.", en: "Client deleted successfully." }));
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
          <ClientsListPanel
            clients={items}
            selectedId={selectedItem?.id ?? null}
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
            <ClientsDetailPanel
              client={isCreating ? null : selectedItem}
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
                <p className="text-sm font-medium mb-2">{t({ ko: "선택된 거래처 없음", en: "No Client Selected" })}</p>
                <p className="text-xs mb-4">
                  {t({ ko: "목록에서 거래처를 선택하여 상세를 확인하세요", en: "Select a client from the list to view details" })}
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
                  {t({ ko: "새 거래처 등록", en: "Create New Client" })}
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
export default function ClientsPage() {
  return (
    <React.Suspense>
      <ClientsPageInner />
    </React.Suspense>
  );
}
