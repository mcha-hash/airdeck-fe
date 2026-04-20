"use client";

import * as React from "react";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { RoleListPanel } from "@/components/setting/roles/role-list-panel";
import { RoleDetailPanel } from "@/components/setting/roles/role-detail-panel";
import { mockRoles } from "@/data/mock-data";
import type { Role } from "@/types/mock-types";
import { Button } from "@/components/ui/button";
import { Plus, ShieldCheck } from "lucide-react";

export default function RolesPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<Role | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const [roles, setRoles] = React.useState<Role[]>(mockRoles);

  const handleSelectItem = (item: Role) => {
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

  const handleSave = (data: Partial<Role>) => {
    if (!data.id) {
      const newRole = { ...data, id: `ROL${Date.now()}` } as Role;
      const updated = [...roles, newRole];
      setRoles(updated);
    } else {
      const updated = roles.map((r) =>
        r.id === data.id ? { ...r, ...data } : r,
      );
      setRoles(updated);
    }
    setSelectedItem(null);
    setIsCreating(false);
  };

  const handleDelete = (id: string) => {
    const updated = roles.filter((r) => r.id !== id);
    setRoles(updated);
    setSelectedItem(null);
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={25}
          maxWidth={60}
          leftPanel={
            <RoleListPanel
              roles={roles}
              selectedId={selectedItem?.id || null}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <RoleDetailPanel
                role={isCreating ? null : selectedItem}
                onClose={handleCloseDetail}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">No Role Selected</p>
                  <p className="text-xs mb-4">
                    Select a role from the list to view or edit permissions
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Define New Role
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
