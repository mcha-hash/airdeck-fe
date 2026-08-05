"use client";
import * as React from "react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/common/page-header";
import { DocumentSubnav } from "@/components/documentation/document-subnav";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { Button } from "@/components/ui/button";
import { Plus, ChevronLeft } from "lucide-react";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useIsMobileView } from "@/hooks/use-mobile";
import { useLanguage } from "@/components/layout/language-provider";

export default function DocumentationLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { rightPanel, setRightPanel } = useDocumentationStore();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(60);
  const isMobileView = useIsMobileView();
  const { t } = useLanguage();

  const handleCreate = () => {
    // This is a placeholder. Each resource page will need its own implementation.
    console.log("Create new document item");
  };

  const defaultRightPanel = (
    <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
      <div className="text-center text-muted-foreground">
        <p className="text-sm font-medium mb-2">
          {t({ ko: "선택된 항목 없음", en: "No item selected" })}
        </p>
        <p className="text-xs mb-4">
          {t({
            ko: "목록에서 항목을 선택하여 상세를 확인하세요",
            en: "Select an item from the list to view details",
          })}
        </p>
        <Button onClick={handleCreate} variant="outline" size="sm">
          <Plus className="mr-2 h-4 w-4" />
          {t({ ko: "새 문서 등록", en: "Create New Document" })}
        </Button>
      </div>
    </div>
  );

  const wrappedRightPanel = (
    <div className="flex flex-col h-full">
      {isMobileView === true && (
        <div className="flex items-center border-b px-2 py-2 shrink-0">
          <Button
            variant="ghost"
            size="default"
            onClick={() => setRightPanel(null)}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t({ ko: "목록", en: "List" })}
          </Button>
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        {rightPanel ?? defaultRightPanel}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "문서", en: "Document" }}
        description={{ ko: "운항 관련 문서를 관리합니다", en: "Manage operational documents" }}
      />
      <DocumentSubnav />
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={children}
          rightPanel={wrappedRightPanel}
          mobileShow={rightPanel !== null ? "right" : "left"}
        />
      </div>
    </div>
  );
}
