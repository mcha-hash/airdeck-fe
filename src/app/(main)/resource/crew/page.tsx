"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Plus, Users } from "lucide-react";
import { CrewListPanel } from "@/components/resource/crew/crew-list-panel";
import { CrewDetailPanel } from "@/components/resource/crew/crew-detail-panel";
import type { CrewFilterValues } from "@/components/resource/crew/crew-filters";
import {
  useCrewList,
  useCreateCrew,
  useUpdateCrew,
  useDeleteCrew,
  type Crew,
  type CrewRequest,
} from "@/services/crew";
import { useLanguage } from "@/components/layout/language-provider";

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

function CrewPageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Crew | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [copiedTemplate, setCopiedTemplate] = React.useState<Partial<CrewRequest> | null>(null);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [crewRole, setCrewRole] = React.useState<string | undefined>(undefined);
  // mission 은 BE 미지원 → 클라이언트 필터링
  const [mission, setMission] = React.useState<string | undefined>(undefined);

  const listQuery = useCrewList({
    keyword: keyword || undefined,
    status,
    crewRole,
  });

  // 외부 진입 (?id=employeeNo) 시 목록 로드 후 자동 선택. 동일 id 1회만 적용.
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
    const match = data.find((c) => c.employeeNo === id);
    if (match) {
      setSelectedItem(match);
      setIsCreating(false);
      appliedExternalIdRef.current = id;
    }
  }, [searchParams, listQuery.data]);

  const createMutation = useCreateCrew();
  const updateMutation = useUpdateCrew();
  const deleteMutation = useDeleteCrew();

  // mission 클라이언트 필터: availableMission(배열) 포함 여부로 매칭
  const items = React.useMemo(() => {
    const raw = listQuery.data ?? [];
    if (!mission) return raw;
    return raw.filter((c) =>
      (c.availableMission ?? []).map((m) => m.toUpperCase()).includes(mission)
    );
  }, [listQuery.data, mission]);

  const handleFilter = (filters: CrewFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
    setCrewRole(normalizeSelect(filters.crewRole));
    setMission(normalizeSelect(filters.mission));
  };

  const handleSave = async (request: CrewRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success(t({ ko: "승무원 정보가 저장되었습니다.", en: "Crew info saved successfully." }));
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        setCopiedTemplate(null);
        toast.success(t({ ko: "승무원이 등록되었습니다.", en: "Crew member registered successfully." }));
      }
    } catch {
      // apiClient 가 이미 서버 메시지로 toast.error 호출. 성공 분기 중단만 하면 됨.
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success(t({ ko: "승무원이 삭제되었습니다.", en: "Crew member deleted successfully." }));
    } catch {
      // apiClient 가 이미 BE 의 error.message 로 toast.error 호출
      // (예: CREW_002 — "비행 이력이 존재하여 삭제할 수 없습니다. 비활성화를 사용해주세요.")
    }
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          mobileShow={selectedItem || isCreating ? "right" : "left"}
          leftPanel={
            <CrewListPanel
              crew={items}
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
              <CrewDetailPanel
                crewMember={isCreating ? null : selectedItem}
                onClose={() => {
                  setIsCreating(false);
                  setSelectedItem(null);
                }}
                onSave={handleSave}
                onDelete={handleDelete}
                isSaving={createMutation.isPending || updateMutation.isPending}
                isDeleting={deleteMutation.isPending}
                onCopyTemplate={setCopiedTemplate}
                createTemplate={copiedTemplate}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <Users className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">{t({ ko: "선택된 크루 없음", en: "No Crew Selected" })}</p>
                  <p className="text-xs mb-4">
                    {t({ ko: "목록에서 크루를 선택하여 프로필을 확인하세요", en: "Select a crew member from the list to view or edit profile" })}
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
                    {t({ ko: "새 크루 등록", en: "Register New Crew" })}
                  </Button>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}

// useSearchParams 가 prerender 시 CSR bailout — Suspense wrap 으로 정적 셸 분리.
export default function CrewPage() {
  return (
    <React.Suspense>
      <CrewPageInner />
    </React.Suspense>
  );
}
