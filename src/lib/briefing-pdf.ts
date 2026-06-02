import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { BriefingPdfDocumentProps } from "@/components/schedule/briefing-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// 브리핑 탭의 미리보기 다이얼로그를 열 때만 fetch 됨.

/** 브리핑 시트 양식을 클라이언트에서 PDF Blob 으로 생성. */
export async function generateBriefingPdfBlob(
  props: BriefingPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { BriefingPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/schedule/briefing-pdf-document"),
  ]);
  const element = React.createElement(
    BriefingPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
