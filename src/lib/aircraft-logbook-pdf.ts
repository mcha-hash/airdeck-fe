import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { AircraftLogbookPdfDocumentProps } from "@/components/fleet-schedule/aircraft-logbook-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// fleet-schedule detail panel 의 Logbook 탭 미리보기 다이얼로그 열릴 때만 fetch 됨.

/** Aircraft logbook 양식을 클라이언트에서 PDF Blob 으로 생성. A4 landscape. */
export async function generateAircraftLogbookPdfBlob(
  props: AircraftLogbookPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { AircraftLogbookPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/fleet-schedule/aircraft-logbook-pdf-document"),
  ]);
  const element = React.createElement(
    AircraftLogbookPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
