"use client";

import * as React from "react";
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

const DEFAULT_PAGE_SIZE = 20;

export default function HeliportsPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Heliport | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");
  const [keyword, setKeyword] = React.useState<string>("");
  const [status, setStatus] = React.useState<string | undefined>(undefined);
  const [page, setPage] = React.useState<number>(0);

  const listQuery = useHeliportList({
    keyword: keyword || undefined,
    status,
    page,
    size: DEFAULT_PAGE_SIZE,
    sort: "heliportCode",
    direction: "ASC",
  });

  const createMutation = useCreateHeliport();
  const updateMutation = useUpdateHeliport();
  const deleteMutation = useDeleteHeliport();

  const items = listQuery.data?.items ?? [];
  const pageInfo = listQuery.data?.page;

  const handleFilter = (filters: HeliportFilterValues) => {
    setKeyword(filters.keyword?.trim() ?? "");
    setStatus(
      !filters.status || filters.status === "All" ? undefined : filters.status
    );
    setPage(0);
  };

  const handleSave = async (request: HeliportRequest, id?: string) => {
    try {
      if (id) {
        const updated = await updateMutation.mutateAsync({ id, body: request });
        setSelectedItem(updated);
        toast.success("헬기장 정보가 저장되었습니다.");
      } else {
        const created = await createMutation.mutateAsync(request);
        setSelectedItem(created);
        setIsCreating(false);
        toast.success("헬기장이 등록되었습니다.");
      }
    } catch {
      // apiClient handles error toast
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      if (selectedItem?.id === id) setSelectedItem(null);
      toast.success("헬기장이 삭제되었습니다.");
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
            page={pageInfo?.number ?? 0}
            pageSize={pageInfo?.size ?? DEFAULT_PAGE_SIZE}
            totalPages={pageInfo?.totalPages}
            totalElements={pageInfo?.totalElements}
            onPageChange={setPage}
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
                <p className="text-sm font-medium mb-2">No Heliport Selected</p>
                <p className="text-xs mb-4">
                  Select a heliport from the list to view details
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
                  Create New Heliport
                </Button>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
