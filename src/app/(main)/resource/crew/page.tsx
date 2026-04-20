"use client";

import * as React from "react";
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

const DEFAULT_PAGE_SIZE = 20;

function normalizeSelect(value?: string) {
  return !value || value === "All" ? undefined : value;
}

export default function CrewPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Crew | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [crewRole, setCrewRole] = React.useState<string | undefined>(undefined);
  const [page, setPage] = React.useState<number>(0);

  const listQuery = useCrewList({
    keyword: keyword || undefined,
    status,
    crewRole,
    page,
    size: DEFAULT_PAGE_SIZE,
    sort: "employeeNo",
    direction: "ASC",
  });

  const createMutation = useCreateCrew();
  const updateMutation = useUpdateCrew();
  const deleteMutation = useDeleteCrew();

  const items = listQuery.data?.items ?? [];
  const pageInfo = listQuery.data?.page;

  const handleFilter = (filters: CrewFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(normalizeSelect(filters.status));
    setCrewRole(normalizeSelect(filters.crewRole));
    setPage(0);
  };

  const handleSave = async (request: CrewRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success("승무원 정보가 저장되었습니다.");
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success("승무원이 등록되었습니다.");
      }
    } catch {
      // noop
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success("승무원이 삭제되었습니다.");
    } catch {
      // noop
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
              page={pageInfo?.number ?? 0}
              pageSize={pageInfo?.size ?? DEFAULT_PAGE_SIZE}
              totalPages={pageInfo?.totalPages}
              totalElements={pageInfo?.totalElements}
              onPageChange={setPage}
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
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <Users className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">No Crew Selected</p>
                  <p className="text-xs mb-4">
                    Select a crew member from the list to view or edit profile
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
                    Register New Crew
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
