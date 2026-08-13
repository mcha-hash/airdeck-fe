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
        return { error: t({ ko: "JSON 객체여야 합니다.", en: "Must be a JSON object." }) };
      }
      // string map 검증
      const map = obj as Record<string, unknown>;
      const entries: Array<[string, string]> = [];
      for (const [k, v] of Object.entries(map)) {
        if (typeof v !== "string") {
          return {
            error: t({
              ko: `'${k}' 값이 문자열이 아닙니다.`,
              en: `Value of '${k}' is not a string.`,
            }),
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
            : t({ ko: "JSON 파싱 실패", en: "JSON parse failed" }),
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
      toast.error(t({ ko: "파일 읽기 실패", en: "Failed to read file" }));
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!previewEntries || previewEntries.length === 0) {
      toast.error(
        t({ ko: "가져올 항목이 없습니다.", en: "No entries to import." }),
      );
      return;
    }
    try {
      await importMutation.mutateAsync(Object.fromEntries(previewEntries));
      toast.success(
        t({
          ko: `${previewEntries.length}개 설정을 가져왔습니다.`,
          en: `Imported ${previewEntries.length} setting(s).`,
        }),
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(t({ ko: "가져오기 실패", en: "Import failed" }));
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            {t({
              ko: `${scope} 설정 가져오기`,
              en: `Import ${scope} Settings`,
            })}
          </DialogTitle>
          <DialogDescription>
            {t({
              ko: "JSON 객체 형식의 settingKey → settingValue 매핑을 업로드하거나 직접 붙여넣으세요.",
              en: "Upload or paste a JSON object mapping settingKey → settingValue.",
            })}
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
              {t({ ko: "JSON 파일 선택", en: "Select JSON file" })}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <span className="text-xs text-muted-foreground">
              {t({
                ko: "또는 아래에 직접 붙여넣기",
                en: "or paste below",
              })}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t({ ko: "JSON 본문", en: "JSON body" })}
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
                {t({ ko: "미리보기", en: "Preview" })} ({previewEntries.length})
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
                          {t({ ko: "건 더", en: "more" })}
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
            {t({
              ko: `가져오기 (${previewEntries?.length ?? 0})`,
              en: `Import (${previewEntries?.length ?? 0})`,
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
