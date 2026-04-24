"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  X,
  User,
  Info,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Crew } from "@/services/crew";
import { useUpdateCrew } from "@/services/crew";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CrewScheduleDetailPanelProps {
  crewMember: Crew | null;
  onClose: () => void;
}

const crewRoles = ["PIC", "SIC", "LOADMASTER", "MAINTENANCE"];

export function CrewScheduleDetailPanel({
  crewMember,
  onClose,
}: CrewScheduleDetailPanelProps) {
  const updateMutation = useUpdateCrew();
  const [crewName, setCrewName] = React.useState("");
  const [crewRole, setCrewRole] = React.useState("PIC");

  React.useEffect(() => {
    if (crewMember) {
      setCrewName(crewMember.crewName ?? "");
      setCrewRole(crewMember.crewRole ?? "PIC");
    }
  }, [crewMember]);

  if (!crewMember) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crewMember.id) return;
    await updateMutation.mutateAsync({
      id: crewMember.id,
      body: {
        employeeNo: crewMember.employeeNo ?? "",
        crewName,
        crewRole,
        email: crewMember.email ?? "",
      },
    });
    toast.success("승무원 정보가 수정되었습니다.");
    onClose();
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Crew Profile
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5 font-mono uppercase tracking-widest">
            ID: {crewMember.employeeNo ?? "-"}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <form
        onSubmit={handleSave}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-4 space-y-4">
            <div className="rounded-lg border p-3 space-y-3 bg-card">
              <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Personnel
              </h3>
              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-sm">Crew Name</Label>
                  <Input
                    value={crewName}
                    onChange={(e) => setCrewName(e.target.value)}
                    className="h-9 text-sm"
                    data-testid="crew-name-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">Role</Label>
                  <Select value={crewRole} onValueChange={setCrewRole}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {crewRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">Employee No.</Label>
                  <Input
                    value={crewMember.employeeNo ?? ""}
                    readOnly
                    disabled
                    className="h-9 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-3 bg-card">
              <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                <Star className="h-4 w-4 text-primary" />
                Status
              </h3>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{crewMember.status ?? "ACTIVE"}</Badge>
                <span className="text-xs text-muted-foreground">
                  Detailed assignment history is shown in /schedule detail
                  panel.
                </span>
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            data-testid="crew-save-button"
          >
            {updateMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
