"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  X,
  Trash2,
  Save,
  ShieldCheck,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import type { Role, Permission } from "@/types/mock-types";
import { mockPermissions } from "@/data/mock-data";

interface RoleDetailPanelProps {
  role: Role | null;
  onClose: () => void;
  onSave: (role: Partial<Role>) => void;
  onDelete: (roleId: string) => void;
}

export function RoleDetailPanel({
  role,
  onClose,
  onSave,
  onDelete,
}: RoleDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Role>>({});
  const [selectedPerms, setSelectedPerms] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (role) {
      setFormData(role);
      setSelectedPerms(role.permissions);
    } else {
      setFormData({
        name: "",
        description: "",
      });
      setSelectedPerms([]);
    }
  }, [role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave({ ...formData, permissions: selectedPerms });
    setIsLoading(false);
  };

  const togglePermission = (id: string) => {
    setSelectedPerms(prev => 
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const isCreating = role === null;

  // Group permissions by module
  const permissionsByModule = React.useMemo(() => {
    const map: Record<string, Permission[]> = {};
    mockPermissions.forEach(p => {
      if (!map[p.module]) map[p.module] = [];
      map[p.module].push(p);
    });
    return map;
  }, []);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {isCreating ? "New Role" : "Role Permissions"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Define a new system role" : `Assign permissions to ${role.name}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => confirm("Delete this role?") && onDelete(role.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Form Area */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-6">
            {/* Basic Role Info */}
            <div className="rounded-lg border p-3 space-y-3 bg-card">
              <div className="grid gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="roleName" className="text-sm">Role Name *</Label>
                  <Input
                    id="roleName"
                    value={formData.name || ""}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Flight Dispatcher"
                    required
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="roleDesc" className="text-sm">Description</Label>
                  <Textarea
                    id="roleDesc"
                    value={formData.description || ""}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe role responsibilities"
                    className="resize-none text-sm"
                    rows={2}
                  />
                </div>
              </div>
            </div>

            {/* Permissions Grid */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2 px-1">
                <Lock className="h-3.5 w-3.5" />
                Access Control
              </h3>
              
              {Object.entries(permissionsByModule).map(([module, perms]) => (
                <div key={module} className="rounded-lg border bg-card overflow-hidden">
                  <div className="bg-muted/30 px-3 py-2 border-b">
                    <span className="text-xs font-bold text-foreground">{module} Module</span>
                  </div>
                  <div className="p-3 grid gap-3">
                    {perms.map((p) => (
                      <div key={p.id} className="flex items-start gap-3">
                        <Checkbox 
                          id={p.id} 
                          checked={selectedPerms.includes(p.id)}
                          onCheckedChange={() => togglePermission(p.id)}
                          className="mt-0.5"
                        />
                        <div className="grid gap-0.5">
                          <label htmlFor={p.id} className="text-sm font-medium cursor-pointer leading-none">
                            {p.name}
                          </label>
                          <p className="text-xs text-muted-foreground">{p.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>

        {/* 3. Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Role
          </Button>
        </div>
      </form>
    </div>
  );
}
