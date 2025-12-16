"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Aircraft } from "@/types/mock-types";
import { X, Plane, Tag, MapPin, Wrench, Pencil, Save, Trash2 } from "lucide-react";

const aircraftStatuses: readonly Aircraft["status"][] = [
  "available",
  "in-flight",
  "maintenance",
  "grounded",
];

interface FleetDetailPanelProps {
  aircraft: Aircraft | null;
  onClose: () => void;
  onSave: (aircraft: Partial<Aircraft>) => void;
  onDelete: (aircraftId: string) => void;
}

const statusInfo: Record<
  Aircraft["status"],
  { color: string; icon: React.ElementType }
> = {
  available: { color: "bg-green-500/10 text-green-600 border-green-500/20", icon: Plane },
  "in-flight": { color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: Plane },
  maintenance: { color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", icon: Wrench },
  grounded: { color: "bg-red-500/10 text-red-600 border-red-500/20", icon: Plane },
};

const EditableDetailRow = ({
  label,
  value,
  isEditing,
  name,
  onChange,
  type = "text",
  options,
}: {
  label: string;
  value: React.ReactNode;
  isEditing: boolean;
  name: keyof Aircraft;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string; value: string } }) => void;
  type?: "text" | "number" | "select";
  options?: readonly string[];
}) => (
  <div className="grid grid-cols-3 items-center gap-2 py-1">
    <Label htmlFor={name} className="text-sm text-muted-foreground">{label}</Label>
    <div className="col-span-2">
      {isEditing ? (
        type === "select" ? (
          <Select
            name={name}
            value={String(value)}
            onValueChange={(val) => onChange({ target: { name, value: val } })}
          >
            <SelectTrigger id={name}>
              <SelectValue placeholder={`Select ${label}`} />
            </SelectTrigger>
            <SelectContent>
              {options?.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            id={name}
            name={name}
            type={type}
            value={String(value ?? '')}
            onChange={onChange}
            className="h-8"
          />
        )
      ) : (
        <div className="text-sm font-medium text-foreground text-right">{value || "-"}</div>
      )}
    </div>
  </div>
);

export function FleetDetailPanel({ aircraft, onClose, onSave, onDelete }: FleetDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editableAircraft, setEditableAircraft] = React.useState<Partial<Aircraft> | null>(null);

  React.useEffect(() => {
    setEditableAircraft(aircraft ? { ...aircraft } : null);
    setIsEditing(false);
  }, [aircraft]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string } }) => {
    const { name, value } = e.target;
    setEditableAircraft(prev => prev ? { ...prev, [name]: value } : null);
  };

  const handleSave = () => {
    if (editableAircraft) {
      onSave(editableAircraft);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditableAircraft(aircraft ? { ...aircraft } : null);
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (aircraft) {
      onDelete(aircraft.id);
    }
  };

  const isCreating = aircraft === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Aircraft" : `Aircraft Details`}
        </h2>
        <div className="flex items-center gap-2">
          {isCreating ? null : isEditing ? (
            <>
              <Button variant="outline" size="sm" onClick={handleCancel}>Cancel</Button>
              <Button size="sm" onClick={handleSave}><Save className="h-4 w-4 mr-2" /> Save</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="icon" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="destructive" size="icon" onClick={handleDelete}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-6 pr-4">
          {isCreating ? (
            <div className="border rounded-lg p-4 h-full bg-background text-center text-muted-foreground">
              <p>Form for creating a new aircraft will appear here.</p>
            </div>
          ) : editableAircraft ? (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Plane className="h-5 w-5" />
                  {editableAircraft.registrationMark}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <EditableDetailRow isEditing={false} label="Aircraft ID" value={editableAircraft.id} name="id" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Registration Mark" value={editableAircraft.registrationMark} name="registrationMark" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Model" value={editableAircraft.model} name="model" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Home Base" value={editableAircraft.homeBase} name="homeBase" onChange={handleInputChange} />
                <EditableDetailRow
                  isEditing={isEditing}
                  label="Status"
                  value={isEditing ? editableAircraft.status : <Badge variant="outline" className={statusInfo[editableAircraft.status as keyof typeof statusInfo].color}>{editableAircraft.status}</Badge>}
                  name="status"
                  onChange={handleInputChange}
                  type="select"
                  options={aircraftStatuses}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
