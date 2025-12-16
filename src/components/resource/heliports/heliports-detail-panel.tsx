"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Heliport } from "@/types/mock-types";
import { X, MapPin, Tag, Pencil, Save, Trash2 } from "lucide-react";

const heliportTypes: readonly Heliport["type"][] = [
  "heliport",
  "hospital",
  "private",
  "offshore",
];

interface HeliportsDetailPanelProps {
  heliport: Heliport | null;
  onClose: () => void;
  onSave: (heliport: Partial<Heliport>) => void;
  onDelete: (heliportId: string) => void;
}

const typeColors: Record<string, string> = {
  heliport: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  hospital: "bg-red-500/10 text-red-600 border-red-500/20",
  private: "bg-green-500/10 text-green-600 border-green-500/20",
  offshore: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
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
  name: string; // Allow string for nested properties like 'coordinates.lat'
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

export function HeliportsDetailPanel({ heliport, onClose, onSave, onDelete }: HeliportsDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editableHeliport, setEditableHeliport] = React.useState<Partial<Heliport> | null>(null);

  React.useEffect(() => {
    setEditableHeliport(heliport ? { ...heliport } : null);
    setIsEditing(false);
  }, [heliport]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string } }) => {
    const { name, value } = e.target;
    if (name.startsWith('coordinates.')) {
        const coordKey = name.split('.')[1] as 'lat' | 'lng';
        setEditableHeliport(prev => prev ? {
            ...prev,
            coordinates: { ...prev.coordinates, [coordKey]: parseFloat(value) }
        } : null);
    } else {
        setEditableHeliport(prev => prev ? { ...prev, [name]: value } : null);
    }
  };

  const handleSave = () => {
    if (editableHeliport) {
      onSave(editableHeliport);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditableHeliport(heliport ? { ...heliport } : null);
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (heliport) {
      onDelete(heliport.id);
    }
  };

  const isCreating = heliport === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Heliport" : `Heliport Details`}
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
              <p>Form for creating a new heliport will appear here.</p>
            </div>
          ) : editableHeliport ? (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MapPin className="h-5 w-5" />
                  {editableHeliport.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <EditableDetailRow isEditing={false} label="Heliport ID" value={editableHeliport.id} name="id" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Name" value={editableHeliport.name} name="name" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Code" value={editableHeliport.code} name="code" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Location" value={editableHeliport.location} name="location" onChange={handleInputChange} />
                <EditableDetailRow
                  isEditing={isEditing}
                  label="Type"
                  value={isEditing ? editableHeliport.type : <Badge variant="outline" className={typeColors[editableHeliport.type as keyof typeof typeColors]}>{editableHeliport.type}</Badge>}
                  name="type"
                  onChange={handleInputChange}
                  type="select"
                  options={heliportTypes}
                />
                <EditableDetailRow isEditing={isEditing} label="Latitude" value={editableHeliport.coordinates?.lat} name="coordinates.lat" onChange={handleInputChange} type="number" />
                <EditableDetailRow isEditing={isEditing} label="Longitude" value={editableHeliport.coordinates?.lng} name="coordinates.lng" onChange={handleInputChange} type="number" />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
