"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CrewMember } from "@/types/mock-types";
import { X, User, Briefcase, Star, Clock, Phone, Pencil, Save, Trash2 } from "lucide-react";

const crewRoles: readonly CrewMember["role"][] = ["pic", "sic", "crew"];

interface CrewDetailPanelProps {
  crewMember: CrewMember | null;
  onClose: () => void;
  onSave: (crewMember: Partial<CrewMember>) => void;
  onDelete: (crewMemberId: string) => void;
}

const roleColors: Record<string, string> = {
  pic: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic: "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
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
  name: keyof CrewMember;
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
                  {option.toUpperCase()}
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

export function CrewDetailPanel({ crewMember, onClose, onSave, onDelete }: CrewDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editableCrewMember, setEditableCrewMember] = React.useState<Partial<CrewMember> | null>(null);

  React.useEffect(() => {
    // For qualifications array, convert to/from comma-separated string for editing
    if (crewMember) {
      setEditableCrewMember({
        ...crewMember,
        qualifications: Array.isArray(crewMember.qualifications) ? crewMember.qualifications.join(", ") : "",
      });
    } else {
      setEditableCrewMember(null);
    }
    setIsEditing(false);
  }, [crewMember]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string } }) => {
    const { name, value } = e.target;
    setEditableCrewMember(prev => prev ? { ...prev, [name]: value } : null);
  };

  const handleSave = () => {
    if (editableCrewMember) {
      // Convert qualifications string back to array before saving
      const dataToSave = {
        ...editableCrewMember,
        qualifications: typeof editableCrewMember.qualifications === 'string' 
          ? editableCrewMember.qualifications.split(',').map(q => q.trim()) 
          : [],
      };
      onSave(dataToSave);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    if (crewMember) {
      setEditableCrewMember({
        ...crewMember,
        qualifications: Array.isArray(crewMember.qualifications) ? crewMember.qualifications.join(", ") : "",
      });
    }
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (crewMember) {
      onDelete(crewMember.id);
    }
  };

  const isCreating = crewMember === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Crew Member" : `Crew Member Details`}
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
              <p>Form for creating a new crew member will appear here.</p>
            </div>
          ) : editableCrewMember ? (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5" />
                  {editableCrewMember.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <EditableDetailRow isEditing={false} label="Crew ID" value={editableCrewMember.id} name="id" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Name" value={editableCrewMember.name} name="name" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Employee ID" value={editableCrewMember.employeeId} name="employeeId" onChange={handleInputChange} />
                <EditableDetailRow
                  isEditing={isEditing}
                  label="Role"
                  value={isEditing ? editableCrewMember.role : <Badge variant="outline" className={roleColors[editableCrewMember.role as keyof typeof roleColors]}>{editableCrewMember.role?.toUpperCase()}</Badge>}
                  name="role"
                  onChange={handleInputChange}
                  type="select"
                  options={crewRoles}
                />
                <EditableDetailRow isEditing={isEditing} label="Qualifications" value={editableCrewMember.qualifications} name="qualifications" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Flight Hours" value={editableCrewMember.flightHours} name="flightHours" onChange={handleInputChange} type="number" />
                <EditableDetailRow isEditing={isEditing} label="Contact Info" value={editableCrewMember.contactInfo} name="contactInfo" onChange={handleInputChange} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
