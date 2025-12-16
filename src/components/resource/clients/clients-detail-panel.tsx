"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Client } from "@/types/mock-types";
import { X, Building2, User, Phone, Mail, MapPin, FileText, Pencil, Save, Trash2 } from "lucide-react";

const contractStatuses: readonly Client["contractStatus"][] = [
  "active",
  "pending",
  "expired",
];

interface ClientsDetailPanelProps {
  client: Client | null;
  onClose: () => void;
  onSave: (client: Partial<Client>) => void;
  onDelete: (clientId: string) => void;
}

const statusColors: Record<string, string> = {
  active: "bg-green-500/10 text-green-600 border-green-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  expired: "bg-red-500/10 text-red-600 border-red-500/20",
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
  name: keyof Client;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string; value: string } }) => void;
  type?: "text" | "number" | "select" | "email";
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

export function ClientsDetailPanel({ client, onClose, onSave, onDelete }: ClientsDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editableClient, setEditableClient] = React.useState<Partial<Client> | null>(null);

  React.useEffect(() => {
    setEditableClient(client ? { ...client } : null);
    setIsEditing(false);
  }, [client]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string } }) => {
    const { name, value } = e.target;
    setEditableClient(prev => prev ? { ...prev, [name]: value } : null);
  };

  const handleSave = () => {
    if (editableClient) {
      onSave(editableClient);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditableClient(client ? { ...client } : null);
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (client) {
      onDelete(client.id);
    }
  };

  const isCreating = client === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Client" : `Client Details`}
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
              <p>Form for creating a new client will appear here.</p>
            </div>
          ) : editableClient ? (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building2 className="h-5 w-5" />
                  {editableClient.companyName}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <EditableDetailRow isEditing={false} label="Client ID" value={editableClient.id} name="id" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Company Name" value={editableClient.companyName} name="companyName" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Contact Person" value={editableClient.contactPerson} name="contactPerson" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Email" value={editableClient.contactEmail} name="contactEmail" onChange={handleInputChange} type="email"/>
                <EditableDetailRow isEditing={isEditing} label="Phone" value={editableClient.contactPhone} name="contactPhone" onChange={handleInputChange} />
                <EditableDetailRow isEditing={isEditing} label="Address" value={editableClient.address} name="address" onChange={handleInputChange} />
                <EditableDetailRow
                  isEditing={isEditing}
                  label="Contract Status"
                  value={isEditing ? editableClient.contractStatus : <Badge variant="outline" className={statusColors[editableClient.contractStatus as keyof typeof statusColors]}>{editableClient.contractStatus}</Badge>}
                  name="contractStatus"
                  onChange={handleInputChange}
                  type="select"
                  options={contractStatuses}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
