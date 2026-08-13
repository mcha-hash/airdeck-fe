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
      setDepartureError(t({ ko: "필수 항목입니다.", en: "Required." }));
      hasError = true;
    }
    if (!arrivalCode.trim()) {
      setArrivalError(t({ ko: "필수 항목입니다.", en: "Required." }));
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
        title={t({ ko: "연료 기본값 삭제", en: "Delete Fuel Default" })}
        description={t({
          ko: "이 연료 기본값을 삭제하시겠습니까?",
          en: "Are you sure you want to delete this fuel default?",
        })}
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
              ? t({ ko: "신규 연료 기본값", en: "New Fuel Default" })
              : t({ ko: "연료 기본값 설정", en: "Fuel Default Settings" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t({
                  ko: "출발·도착 구간의 기본 연료량 등록",
                  en: "Register default fuel for a route segment",
                })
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
                {t({ ko: "기본 정보", en: "Basic Info" })}
              </TabsTrigger>
              {!isCreating && (
                <TabsTrigger value="system">
                  {t({ ko: "시스템", en: "System" })}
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
                        {t({ ko: "출발 헬리포트 *", en: "Departure Heliport *" })}
                      </Label>
                      <HeliportCombobox
                        value={departureCode}
                        onChange={(key) => {
                          setDepartureCode(key);
                          if (departureError) setDepartureError(undefined);
                        }}
                        error={!!departureError}
                        disabled={!isCreating}
                        placeholder={t({
                          ko: "출발 헬리포트 선택",
                          en: "Select departure heliport",
                        })}
                        data-testid="fuel-default-departure-combo"
                      />
                      {departureError ? (
                        <p className="text-destructive text-xs">
                          {departureError}
                        </p>
                      ) : !isCreating ? (
                        <p className="text-xs text-muted-foreground">
                          {t({
                            ko: "출발지는 생성 후 변경 불가입니다.",
                            en: "Departure cannot be changed after creation.",
                          })}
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
                        {t({ ko: "도착 헬리포트 *", en: "Arrival Heliport *" })}
                      </Label>
                      <HeliportCombobox
                        value={arrivalCode}
                        onChange={(key) => {
                          setArrivalCode(key);
                          if (arrivalError) setArrivalError(undefined);
                        }}
                        error={!!arrivalError}
                        disabled={!isCreating}
                        placeholder={t({
                          ko: "도착 헬리포트 선택",
                          en: "Select arrival heliport",
                        })}
                        data-testid="fuel-default-arrival-combo"
                      />
                      {arrivalError ? (
                        <p className="text-destructive text-xs">
                          {arrivalError}
                        </p>
                      ) : !isCreating ? (
                        <p className="text-xs text-muted-foreground">
                          {t({
                            ko: "도착지는 생성 후 변경 불가입니다.",
                            en: "Arrival cannot be changed after creation.",
                          })}
                        </p>
                      ) : null}
                    </div>

                    {/* 기본 연료량 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="fuelKg" className="text-sm">
                        {t({ ko: "기본 연료량 (kg)", en: "Default Fuel (kg)" })}
                      </Label>
                      <Input
                        id="fuelKg"
                        type="number"
                        min={0}
                        value={fuelKg}
                        onChange={(e) => setFuelKg(e.target.value)}
                        placeholder="예: 500"
                        className="h-9 text-sm"
                        data-testid="fuel-default-fuel-kg-input"
                      />
                    </div>

                    {/* 비고 */}
                    <div className="space-y-1.5">
                      <Label htmlFor="remark" className="text-sm">
                        {t({ ko: "비고", en: "Remark" })}
                      </Label>
                      <Textarea
                        id="remark"
                        value={remark}
                        onChange={(e) => setRemark(e.target.value)}
                        placeholder={t({
                          ko: "예: 우기 추가 연료 포함",
                          en: "e.g. Includes extra fuel for rainy season",
                        })}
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
                        {t({ ko: "시스템 정보", en: "System Info" })}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">
                          {t({ ko: "ID", en: "ID" })}
                        </dt>
                        <dd className="font-mono break-all">{item.id}</dd>
                        {item.createdAt && (
                          <>
                            <dt className="text-muted-foreground">
                              {t({ ko: "생성일시", en: "Created At" })}
                            </dt>
                            <dd className="font-mono">{item.createdAt}</dd>
                          </>
                        )}
                        {item.updatedAt && (
                          <>
                            <dt className="text-muted-foreground">
                              {t({ ko: "수정일시", en: "Updated At" })}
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
            {t({ ko: "저장", en: "Save" })}
          </Button>
        </div>
      </form>
    </div>
  );
}
