import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { DailyFlightLogPdfDocumentProps } from "@/components/documentation/daily-flight-log/daily-flight-log-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// daily-flight-log detail panel / view 다이얼로그의 PDF 미리보기 열릴 때만 fetch 됨.

/** Daily Flight Log 양식을 클라이언트에서 PDF Blob 으로 생성. A4 portrait. */
export async function generateDailyFlightLogPdfBlob(
  props: DailyFlightLogPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { DailyFlightLogPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import(
      "@/components/documentation/daily-flight-log/daily-flight-log-pdf-document"
    ),
  ]);
  const element = React.createElement(
    DailyFlightLogPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
