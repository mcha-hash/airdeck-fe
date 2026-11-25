"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, X, Trash2, Save, Fuel, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  RouteSegmentDefaultResponse,
  RouteSegmentDefaultRequest,
} from "@/services/route-segment-default";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HeliportCombobox } from "@/components/common/domain-comboboxes";
import { L } from "@/lib/i18n/common";

interface RouteSegmentDefaultDetailPanelProps {
  item: RouteSegmentDefaultResponse | null;
  onClose: () => void;
  onSave: (data: RouteSegmentDefaultRequest, isCreating: boolean) => void;
  onDelete: (id: string) => void;
  isSaving?: boolean;
}

export function RouteSegmentDefaultDetailPanel({
  item,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
}: RouteSegmentDefaultDetailPanelProps) {
  const isCreating = item === null;
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [departureCode, setDepartureCode] = React.useState("");
  const [arrivalCode, setArrivalCode] = React.useState("");
  const [fuelKg, setFuelKg] = React.useState<string>("");
  const [remark, setRemark] = React.useState("");

  const [departureError, setDepartureError] = React.useState<
    string | undefined
  >();
  const [arrivalError, setArrivalError] = React.useState<
    string | undefined
  >();

  React.useEffect(() => {
    if (item) {
      setDepartureCode(item.departureHeliportCode ?? "");
      setArrivalCode(item.arrivalHeliportCode ?? "");
      setFuelKg(item.defaultFuelKg != null ? String(item.defaultFuelKg) : "");
      setRemark(item.remark ?? "");
    } else {
      setDepartureCode("");
      setArrivalCode("");
      setFuelKg("");
      setRemark("");
    }
    setDepartureError(undefined);
    setArrivalError(undefined);
  }, [item]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let hasError = false;
    if (!departureCode.trim()) {
      setDepartureError(t("resource.fuel-defaults.route-segment-default-detail-panel.required"));
      hasError = true;
    }
    if (!arrivalCode.trim()) {
      setArrivalError(t("resource.fuel-defaults.route-segment-default-detail-panel.required"));
      hasError = true;
    }
    if (hasError) return;

    const parsedFuel =
      fuelKg.trim() !== "" ? Number(fuelKg.trim()) : undefined;

    onSave(
      {
        departureHeliportCode: departureCode.trim(),
        arrivalHeliportCode: arrivalCode.trim(),
        defaultFuelKg: parsedFuel,
        remark: remark.trim() || undefined,
      },
      isCreating,
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("resource.fuel-defaults.route-segment-default-detail-panel.deleteFuelDefault")}
        description={t("resource.fuel-defaults.route-segment-default-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={() => {
          if (item?.id) onDelete(item.id);
        }}
      />

      {/* Header */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Fuel className="h-5 w-5 text-blue-500" />
            {isCreating
              ? t("resource.fuel-defaults.route-segment-default-detail-panel.newFuelDefault")
              : t("resource.fuel-defaults.route-segment-default-detail-panel.fuelDefaultSettings")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("resource.fuel-defaults.route-segment-default-detail-panel.registerDefaultFuelFor")
              : `${item?.departureHeliportCode ?? "-"} → ${item?.arrivalHeliportCode ?? "-"}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!canWrite("resource")}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="profile"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="profile">
                {t("resource.fuel-defaults.route-segment-default-detail-panel.basicInfo")}
              </TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="system">
                  {t("resource.fuel-defaults.route-segment-default-detail-panel.system")}
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4 space-y-4">
                <TabsContent value="profile" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    {/* 출발 헬리포트 */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="depHeliport"
                        className={cn(
                          "text-sm",
                          departureError && "text-destructive",
                        )}
                      >
                        {t("resource.fuel-defaults.route-segment-default-detail-panel.departureHeliport")}
                      </Label>
                      <HeliportCombobox
                        value={departureCode}
                        onChange={(key) => {
                          setDepartureCode(key);
                          if (departureError) setDepartureError(undefined);
                        }}
                        error={!!departureError}
                        disabled={!isCreating}
                        placeholder={t("resource.fuel-defaults.route-segment-default-detail-panel.selectDepartureHeliport")}
                        data-testid="fuel-default-departure-combo"
                      />
                      {departureError ? (
                        <p className="text-destructive text-xs">
                          {departureError}
                        </p>
                      ) : !isCreating ? (
                        <p className="text-xs text-muted-foreground">
                          {t("resource.fuel-defaults.route-segment-default-detail-panel.departureCannotBeChanged")}
                        </p>
                      ) : null}
                    </div>

                    {/* 도착 헬리포트 */}
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="arrHeliport"
                        className={cn(
                          "text-sm",
                          arrivalError && "text-destructive",
                        )}
                      >
                        {t("resource.fuel-defaults.route-segment-default-detail-panel.arrivalHeliport")}
                      </Label>
                      <HeliportCombobox
                        value={arrivalCode}
                        onChange={(key) => {
                          setArrivalCode(key);
                          if (arrivalError) setArrivalError(undefined);
                        }}
                        error={!!arrivalError}
                        disabled={!isCreating}
                        placeholder={t("resource.fuel-defaults.route-segment-default-detail-panel.selectArrivalHeliport")}
                        data-testid="fuel-default-arrival-combo"
                      />
                      {arrivalError ? (
                        <p className="text-destructive text-xs">
                          {arrivalError}
                        </p>
                      ) : !isCreating ? (
                        <p className="text-xs text-muted-foreground">
                          {t("resource.fuel-defaults.route-segment-default-detail-panel.arrivalCannotBeChanged")}
                        </p>
                      ) : null}
                    </div>

                    {/* 기본 연료량 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="fuelKg" className="text-sm">
                        {t("resource.fuel-defaults.route-segment-default-detail-panel.defaultFuelKg")}
                      </Label>
                      <Input
                        id="fuelKg"
                        type="number"
                        min={0}
                        value={fuelKg}
                        onChange={(e) => setFuelKg(e.target.value)}
                        placeholder={t("resource.fuel-defaults.route-segment-default-detail-panel.eG500")}
                        className="h-9 text-sm"
                        data-testid="fuel-default-fuel-kg-input"
                      />
                    </div>

                    {/* 비고 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="remark" className="text-sm">
                        {t("resource.fuel-defaults.route-segment-default-detail-panel.remark")}
                      </Label>
                      <Textarea
                        id="remark"
                        value={remark}
                        onChange={(e) => setRemark(e.target.value)}
                        placeholder={t("resource.fuel-defaults.route-segment-default-detail-panel.eGIncludesExtra")}
                        className="resize-none text-sm"
                        rows={2}
                        data-testid="fuel-default-remark-input"
                      />
                    </div>
                  </div>
                </TabsContent>

                {!isCreating && item ? (
                  <TabsContent value="system" className="space-y-4 mt-0">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Settings className="h-4 w-4 text-primary" />
                        {t("resource.fuel-defaults.route-segment-default-detail-panel.systemInfo")}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">
                          {t("resource.fuel-defaults.route-segment-default-detail-panel.id")}
                        </dt>
                        <dd className="font-mono break-all">{item.id}</dd>
                        {item.createdAt && (
                          <>
                            <dt className="text-muted-foreground">
                              {t("resource.fuel-defaults.route-segment-default-detail-panel.createdAt")}
                            </dt>
                            <dd className="font-mono">{item.createdAt}</dd>
                          </>
                        )}
                        {item.updatedAt && (
                          <>
                            <dt className="text-muted-foreground">
                              {t(L.updatedAt)}
                            </dt>
                            <dd className="font-mono">{item.updatedAt}</dd>
                          </>
                        )}
                      </dl>
                    </div>
                  </TabsContent>
                ) : null}
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        {/* Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
          >
            {t(L.cancel)}
          </Button>
          <Button
            type="submit"
            disabled={isSaving || !canWrite("resource")}
          >
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {t("resource.fuel-defaults.route-segment-default-detail-panel.save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
