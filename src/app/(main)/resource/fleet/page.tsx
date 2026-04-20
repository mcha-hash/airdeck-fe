"use client";

import * as React from "react";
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

const DEFAULT_PAGE_SIZE = 20;

export default function FleetPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Aircraft | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");
  const [keyword, setKeyword] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(0);

  const listQuery = useAircraftList({
    keyword: keyword || undefined,
    page,
    size: DEFAULT_PAGE_SIZE,
    sort: "registrationNo",
    direction: "ASC",
  });

  const createMutation = useCreateAircraft();
  const updateMutation = useUpdateAircraft();
  const deleteMutation = useDeleteAircraft();

  const items = listQuery.data?.items ?? [];
  const pageInfo = listQuery.data?.page;

  const handleFilter = (filters: FleetFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setPage(0);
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
        toast.success("기체 정보가 저장되었습니다.");
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success("기체가 등록되었습니다.");
      }
    } catch {
      // apiClient 가 이미 토스트 표시
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
      toast.success("기체가 삭제되었습니다.");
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
        leftPanel={
          <FleetListPanel
            aircrafts={items}
            selectedId={selectedItem?.id ?? null}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onFilter={handleFilter}
            onSelect={handleSelectItem}
            onCreate={handleCreate}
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
                <p className="text-sm font-medium mb-2">No Aircraft Selected</p>
                <p className="text-xs mb-4">
                  Select an aircraft from the list to view details
                </p>
                <Button onClick={handleCreate} variant="outline" size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Create New Aircraft
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
