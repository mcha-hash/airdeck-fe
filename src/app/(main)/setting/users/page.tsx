"use client";

import * as React from "react";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { UserListPanel } from "@/components/setting/users/user-list-panel";
import { UserDetailPanel } from "@/components/setting/users/user-detail-panel";
import { mockUsers } from "@/data/mock-data";
import type { User } from "@/types/mock-types";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function UsersPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<User | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");

  const [users, setUsers] = React.useState<User[]>(mockUsers);
  const [filteredUsers, setFilteredUsers] = React.useState<User[]>(mockUsers);

  const handleFilter = (filters: {
    name: string;
    username: string;
    role: string;
  }) => {
    let filtered = [...users];

    if (filters.name) {
      filtered = filtered.filter((u) =>
        u.name.toLowerCase().includes(filters.name.toLowerCase())
      );
    }
    if (filters.username) {
      filtered = filtered.filter((u) =>
        u.username.toLowerCase().includes(filters.username.toLowerCase())
      );
    }
    if (filters.role && filters.role !== "All") {
      filtered = filtered.filter((u) => u.role === filters.role);
    }

    setFilteredUsers(filtered);
  };

  const handleSelectItem = (item: User) => {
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

  const handleSave = (data: Partial<User>) => {
    if (!data.id) {
      const newUser = { ...data, id: `USR${Date.now()}` } as User;
      const updated = [...users, newUser];
      setUsers(updated);
      setFilteredUsers(updated);
    } else {
      const updated = users.map((u) => (u.id === data.id ? { ...u, ...data } : u));
      setUsers(updated);
      setFilteredUsers(updated);
    }
    setSelectedItem(null);
    setIsCreating(false);
  };

  const handleDelete = (id: string) => {
    const updated = users.filter((u) => u.id !== id);
    setUsers(updated);
    setFilteredUsers(updated);
    setSelectedItem(null);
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
            <UserListPanel
              users={filteredUsers}
              selectedId={selectedItem?.id || null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <UserDetailPanel
                user={isCreating ? null : selectedItem}
                onClose={handleCloseDetail}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <p className="text-sm font-medium mb-2">No User Selected</p>
                  <p className="text-xs mb-4">
                    Select a user from the list to manage their account
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Create New User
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
