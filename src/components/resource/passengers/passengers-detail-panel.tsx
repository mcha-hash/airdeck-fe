"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Passenger } from "@/types/mock-types";
import { X, User, Building2, Phone, Briefcase, Calendar, MapPin, Shield, Pencil, Save, Trash2 } from "lucide-react";

const passengerGroups: readonly Passenger["group"][] = ["internal", "external"];

interface PassengersDetailPanelProps {
  passenger: Passenger | null;
  onClose: () => void;
  onSave: (passenger: Partial<Passenger>) => void;
  onDelete: (passengerId: string) => void;
}

const groupColors: Record<string, string> = {
  internal: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  external: "bg-green-500/10 text-green-600 border-green-500/20",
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
  name: keyof Passenger;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string; value: string | boolean } }) => void;
  type?: "text" | "number" | "select" | "switch" | "date";
  options?: readonly string[];
}) => (
  <div className="grid grid-cols-3 items-center gap-2 py-1">
    <Label htmlFor={name} className="text-sm text-muted-foreground">{label}</Label>
    <div className="col-span-2 flex justify-end">
      {isEditing ? (
        type === "select" ? (
          <Select
            name={name}
            value={String(value)}
            onValueChange={(val) => onChange({ target: { name, value: val } })}
          >
            <SelectTrigger id={name} className="h-8">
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
        ) : type === 'switch' ? (
            <Switch
                id={name}
                name={name}
                checked={!!value}
                onCheckedChange={(checked) => onChange({ target: { name, value: checked }})}
            />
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
        <div className="text-sm font-medium text-foreground text-right">{typeof value === 'boolean' ? (value ? 'Yes' : 'No') : (value || "-")}</div>
      )}
    </div>
  </div>
);

export function PassengersDetailPanel({ passenger, onClose, onSave, onDelete }: PassengersDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editablePassenger, setEditablePassenger] = React.useState<Partial<Passenger> | null>(null);

  React.useEffect(() => {
    setEditablePassenger(passenger ? { ...passenger } : null);
    setIsEditing(false);
  }, [passenger]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string | boolean } }) => {
    const { name, value } = e.target;
    setEditablePassenger(prev => prev ? { ...prev, [name]: value } : null);
  };

  const handleSave = () => {
    if (editablePassenger) {
      onSave(editablePassenger);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditablePassenger(passenger ? { ...passenger } : null);
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (passenger) {
      onDelete(passenger.id);
    }
  };

  const isCreating = passenger === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Passenger" : `Passenger Details`}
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
              <p>Form for creating a new passenger will appear here.</p>
            </div>
          ) : editablePassenger ? (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5" />
                  {editablePassenger.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <EditableDetailRow isEditing={false} label="Passenger ID" value={editablePassenger.id} name="id" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Name" value={editablePassenger.name} name="name" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Date of Birth" value={editablePassenger.dob} name="dob" onChange={handleInputChange} type="date" />
                <EditableDetailRow isEditing={isEditing} label="Phone" value={editablePassenger.phone} name="phone" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Company" value={editablePassenger.company} name="company" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Position" value={editablePassenger.position} name="position" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Address" value={editablePassenger.address} name="address" onChange={handleInputChange} />
                <EditableDetailRow
                  isEditing={isEditing}
                  label="Group"
                  value={isEditing ? editablePassenger.group : <Badge variant="outline" className={groupColors[editablePassenger.group as keyof typeof groupColors]}>{editablePassenger.group}</Badge>}
                  name="group"
                  onChange={handleInputChange}
                  type="select"
                  options={passengerGroups}
                />
                <EditableDetailRow isEditing={isEditing} label="Privacy Consent" value={editablePassenger.privacyConsent} name="privacyConsent" onChange={handleInputChange} type="switch" />
                <EditableDetailRow isEditing={isEditing} label="Data Expiry Date" value={editablePassenger.dataExpiryDate} name="dataExpiryDate" onChange={handleInputChange} type="date" />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
