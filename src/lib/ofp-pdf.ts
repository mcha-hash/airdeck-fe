import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { OfpPdfDocumentProps } from "@/components/schedule/ofp-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// OFP 오버레이의 미리보기 다이얼로그를 열 때만 fetch 됨.

/** OFP(운항계획서) 양식을 클라이언트에서 PDF Blob 으로 생성. */
export async function generateOfpPdfBlob(
  props: OfpPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { OfpPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/schedule/ofp-pdf-document"),
  ]);
  const element = React.createElement(
    OfpPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
