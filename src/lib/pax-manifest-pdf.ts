import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { SchedulePaxPdfDocumentProps } from "@/components/schedule/schedule-pax-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only (DOMMatrix 등 브라우저 globals 의존) → dynamic import 로 lazy load.
// 초기 번들에서 분리되어 PAX 탭 진입·업로드 시점에만 fetch 됨.

/** PAX manifest 양식을 클라이언트에서 PDF Blob 으로 생성. */
export async function generatePaxManifestPdfBlob(
  props: SchedulePaxPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { SchedulePaxPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/schedule/schedule-pax-pdf-document"),
  ]);
  const element = React.createElement(
    SchedulePaxPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
