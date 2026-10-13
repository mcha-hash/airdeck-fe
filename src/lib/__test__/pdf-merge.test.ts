import { PDFDocument } from "pdf-lib";
import { mergePdfBlobs } from "@/lib/pdf-utils";

// mergePdfBlobs — 브리핑 PDF 뒤에 OFP·W&B 저장본을 이어 붙이는 합본.

async function makePdf(pages: number): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}

function bytesOf(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as ArrayBuffer);
    r.readAsArrayBuffer(blob);
  });
}

async function pageCount(blob: Blob): Promise<number> {
  return (await PDFDocument.load(await bytesOf(blob))).getPageCount();
}

describe("mergePdfBlobs", () => {
  test("본문 뒤에 첨부 PDF 페이지를 순서대로 모두 붙인다", async () => {
    const merged = await mergePdfBlobs(await makePdf(2), [
      await makePdf(1),
      await makePdf(3),
    ]);
    expect(await pageCount(merged)).toBe(6);
  });

  test("첨부가 없으면 본문을 그대로 돌려준다", async () => {
    const main = await makePdf(1);
    expect(await mergePdfBlobs(main, [])).toBe(main);
  });

  test("PDF 가 아닌 첨부는 건너뛰고 나머지는 붙인다", async () => {
    const notPdf = new Blob(['{"error":"not found"}'], { type: "application/json" });
    const merged = await mergePdfBlobs(await makePdf(1), [notPdf, await makePdf(1)]);
    expect(await pageCount(merged)).toBe(2);
  });
});
