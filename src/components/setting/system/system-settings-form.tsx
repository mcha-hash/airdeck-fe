"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Save,
  Settings,
  Bell,
  Globe,
  Database,
  ShieldAlert,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { SystemSettings } from "@/types/mock-types";
import { mockSystemSettings } from "@/data/mock-data";

export function SystemSettingsForm() {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<SystemSettings>(mockSystemSettings);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 800));
    console.log("Saving system settings:", formData);
    setIsLoading(false);
  };

  const updateField = (field: keyof SystemSettings, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="h-full flex flex-col bg-background">
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-8 max-w-3xl mx-auto">
            {/* General Configuration */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-primary border-b border-primary/10 pb-2">
                <Globe className="h-4 w-4" />
                <h3 className="text-sm font-bold uppercase tracking-widest">General Configuration</h3>
              </div>
              <div className="grid gap-4 bg-muted/20 p-5 rounded-2xl border border-border/40 shadow-inner">
                <div className="space-y-1.5">
                  <Label htmlFor="siteTitle" className="text-xs font-bold text-muted-foreground uppercase">Site Title</Label>
                  <Input
                    id="siteTitle"
                    value={formData.siteTitle}
                    onChange={(e) => updateField("siteTitle", e.target.value)}
                    className="bg-background"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="timezone" className="text-xs font-bold text-muted-foreground uppercase">Default Timezone</Label>
                    <Select value={formData.defaultTimezone} onValueChange={(v) => updateField("defaultTimezone", v)}>
                      <SelectTrigger className="bg-background font-mono text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Asia/Seoul">Asia/Seoul (UTC+9)</SelectItem>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">America/New_York (UTC-5)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dateFormat" className="text-xs font-bold text-muted-foreground uppercase">Date Format</Label>
                    <Select value={formData.dateFormat} onValueChange={(v) => updateField("dateFormat", v)}>
                      <SelectTrigger className="bg-background font-mono text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                        <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                        <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </section>

            {/* System Status */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-primary border-b border-primary/10 pb-2">
                <ShieldAlert className="h-4 w-4" />
                <h3 className="text-sm font-bold uppercase tracking-widest">System Status & Access</h3>
              </div>
              <div className="space-y-3 bg-muted/20 p-5 rounded-2xl border border-border/40 shadow-inner">
                <div className="flex items-center justify-between p-3 rounded-lg border bg-background shadow-sm">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold">Maintenance Mode</Label>
                    <p className="text-xs text-muted-foreground">Only administrators can access the system</p>
                  </div>
                  <Switch
                    checked={formData.maintenanceMode}
                    onCheckedChange={(checked) => updateField("maintenanceMode", checked)}
                  />
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border bg-background shadow-sm">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold">Public Registration</Label>
                    <p className="text-xs text-muted-foreground">Allow anyone to create a new account</p>
                  </div>
                  <Switch
                    checked={formData.allowPublicRegistration}
                    onCheckedChange={(checked) => updateField("allowPublicRegistration", checked)}
                  />
                </div>
              </div>
            </section>

            {/* Email Notifications */}
            <section className="space-y-4 pb-8">
              <div className="flex items-center gap-2 text-primary border-b border-primary/10 pb-2">
                <Bell className="h-4 w-4" />
                <h3 className="text-sm font-bold uppercase tracking-widest">Email Notifications</h3>
              </div>
              <div className="bg-muted/20 p-5 rounded-2xl border border-border/40 shadow-inner">
                <div className="space-y-1.5">
                  <Label htmlFor="notifyEmail" className="text-xs font-bold text-muted-foreground uppercase">System Notification Email</Label>
                  <Input
                    id="notifyEmail"
                    type="email"
                    value={formData.notificationEmail}
                    onChange={(e) => updateField("notificationEmail", e.target.value)}
                    placeholder="alerts@k-aviation.com"
                    className="bg-background"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1 px-1">
                    All system alerts and reservation notifications will be sent to this address.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-border p-4 bg-card/50 backdrop-blur-sm flex items-center justify-end shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
          <Button type="submit" disabled={isLoading} className="h-9 px-10 text-xs font-bold uppercase tracking-wider shadow-md">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Applying...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Configurations
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
