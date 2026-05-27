import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { FlightplanPdfDocumentProps } from "@/components/schedule/flightplan-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// FPL 탭의 미리보기 다이얼로그를 열 때만 fetch 됨.

/** 비행계획서(FPL) 양식을 클라이언트에서 PDF Blob 으로 생성. */
export async function generateFlightplanPdfBlob(
  props: FlightplanPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { FlightplanPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/schedule/flightplan-pdf-document"),
  ]);
  const element = React.createElement(
    FlightplanPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
