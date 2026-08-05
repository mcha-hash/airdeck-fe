import { isKnownPdfjsLoadWarning } from "@/lib/pdfjs-warning-filter";

// react-pdf 의 Document 가 onLoadError 콜백 전에 찍는 vendor console.error 판별 로직.
// 화이트리스트에 없는 메시지는 절대 걸러지면 안 된다 — 무관한 실제 버그를 가리면 안 되므로.
describe("isKnownPdfjsLoadWarning", () => {
  test("pdf.js 의 알려진 로드 실패 예외는 걸러진다", () => {
    expect(
      isKnownPdfjsLoadWarning("Warning: InvalidPDFException: Invalid PDF structure."),
    ).toBe(true);
    expect(
      isKnownPdfjsLoadWarning("Warning: MissingPDFException: Missing PDF."),
    ).toBe(true);
    expect(
      isKnownPdfjsLoadWarning(
        "Warning: UnexpectedResponseException: Unexpected server response.",
      ),
    ).toBe(true);
    expect(
      isKnownPdfjsLoadWarning("Warning: PasswordException: No password given"),
    ).toBe(true);
  });

  test("무관한 console.error 메시지는 걸러지지 않는다", () => {
    expect(isKnownPdfjsLoadWarning("TypeError: something else failed")).toBe(
      false,
    );
    expect(isKnownPdfjsLoadWarning("Warning: React does something else")).toBe(
      false,
    );
    expect(isKnownPdfjsLoadWarning("InvalidPDFException without prefix")).toBe(
      false,
    );
  });

  test("문자열이 아닌 첫 인자는 걸러지지 않는다", () => {
    expect(isKnownPdfjsLoadWarning(new Error("boom"))).toBe(false);
    expect(isKnownPdfjsLoadWarning(undefined)).toBe(false);
    expect(isKnownPdfjsLoadWarning(null)).toBe(false);
  });
});
