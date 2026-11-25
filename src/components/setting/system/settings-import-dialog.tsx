"use client";

import * as React from "react";
import { toast } from "sonner";
import { Upload, FileJson, AlertTriangle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { useImportSettings, type SettingScope } from "@/services/settings";
import { L } from "@/lib/i18n/common";

interface Props {
  scope: SettingScope;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsImportDialog({ scope, open, onOpenChange }: Props) {
  const { t } = useLanguage();
  const importMutation = useImportSettings(scope);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [jsonText, setJsonText] = React.useState("");
  const [parseError, setParseError] = React.useState<string | null>(null);

  // 다이얼로그 닫힐 때 상태 리셋
  React.useEffect(() => {
    if (!open) {
      setJsonText("");
      setParseError(null);
    }
  }, [open]);

  const parsed = (() => {
    if (!jsonText.trim()) return null;
    try {
      const obj = JSON.parse(jsonText) as unknown;
      if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
        return { error: t("setting.system.settings-import-dialog.mustBeAJson") };
      }
      // string map 검증
      const map = obj as Record<string, unknown>;
      const entries: Array<[string, string]> = [];
      for (const [k, v] of Object.entries(map)) {
        if (typeof v !== "string") {
          return {
            error: t("setting.system.settings-import-dialog.valueOfKIs", { k }),
          };
        }
        entries.push([k, v]);
      }
      return { entries };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : t("setting.system.settings-import-dialog.jsonParseFailed"),
      };
    }
  })();

  const previewEntries = parsed && "entries" in parsed ? parsed.entries : null;
  const currentError = parsed && "error" in parsed ? parsed.error : null;

  React.useEffect(() => {
    setParseError(currentError ?? null);
  }, [currentError]);

  const handleFilePick = () => fileInputRef.current?.click();
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => {
      toast.error(t("setting.system.settings-import-dialog.failedToReadFile"));
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!previewEntries || previewEntries.length === 0) {
      toast.error(
        t("setting.system.settings-import-dialog.noEntriesToImport"),
      );
      return;
    }
    try {
      await importMutation.mutateAsync(Object.fromEntries(previewEntries));
      toast.success(
        t("setting.system.settings-import-dialog.importedPreviewentriescountSettingS", { previewEntriesCount: previewEntries.length }),
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(t("setting.system.settings-import-dialog.importFailed"));
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            {t("setting.system.settings-import-dialog.importScopeSettings", { scope })}
          </DialogTitle>
          <DialogDescription>
            {t("setting.system.settings-import-dialog.uploadOrPasteA")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 space-y-3 overflow-auto px-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleFilePick}
            >
              <FileJson className="mr-1.5 h-3.5 w-3.5" />
              {t("setting.system.settings-import-dialog.selectJsonFile")}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <span className="text-xs text-muted-foreground">
              {t("setting.system.settings-import-dialog.orPasteBelow")}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("setting.system.settings-import-dialog.jsonBody")}
            </Label>
            <Textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={10}
              placeholder='{\n  "max_login_attempts": "5",\n  "session_timeout_min": "30"\n}'
              className="font-mono text-xs resize-none"
            />
          </div>

          {parseError && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
              <AlertTriangle className="h-3.5 w-3.5 flex-none mt-0.5" />
              <p className="flex-1 font-mono">{parseError}</p>
            </div>
          )}

          {previewEntries && previewEntries.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t("setting.system.settings-import-dialog.preview")} ({previewEntries.length})
              </Label>
              <div className="rounded-md border border-border bg-muted/30 p-2 max-h-40 overflow-auto">
                <table className="w-full text-xs font-mono">
                  <tbody>
                    {previewEntries.slice(0, 30).map(([k, v]) => (
                      <tr key={k} className="border-b border-border/50 last:border-0">
                        <td className="py-1 pr-3 text-center text-foreground font-semibold align-middle">
                          {k}
                        </td>
                        <td className="py-1 text-center text-muted-foreground break-all">
                          {v}
                        </td>
                      </tr>
                    ))}
                    {previewEntries.length > 30 && (
                      <tr>
                        <td colSpan={2} className="py-1 text-muted-foreground">
                          + {previewEntries.length - 30}{" "}
                          {t("setting.system.settings-import-dialog.more")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t(L.cancel)}
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={
              !previewEntries ||
              previewEntries.length === 0 ||
              importMutation.isPending
            }
          >
            {importMutation.isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" />
            )}
            {t("setting.system.settings-import-dialog.importP", { p: previewEntries?.length ?? 0 })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
