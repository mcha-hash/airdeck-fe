import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { WbManifestPdfDocumentProps } from "@/components/documentation/wb/wb-manifest-pdf-document";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// W&B 탭의 미리보기 다이얼로그를 열 때만 fetch 됨.

/** W&B manifest 양식을 클라이언트에서 PDF Blob 으로 생성. */
export async function generateWbManifestPdfBlob(
  props: WbManifestPdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { WbManifestPdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/documentation/wb/wb-manifest-pdf-document"),
  ]);
  const element = React.createElement(
    WbManifestPdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}
