import { checkPdfBlob } from "@/lib/pdf-utils";

// PDF 뷰어에 넘기기 전 조기 판별 로직 — BE 가 에러 JSON/HTML 을 200 OK 로 반환해도
// react-pdf 의 InvalidPDFException 까지 가지 않고 여기서 형식 오류로 잡아야 한다.
describe("checkPdfBlob", () => {
  test("%PDF- 매직바이트로 시작하면 문제 없음(null)", async () => {
    const blob = new Blob(["%PDF-1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj"], {
      type: "application/pdf",
    });
    expect(await checkPdfBlob(blob)).toBeNull();
  });

  test("빈 Blob 은 empty", async () => {
    const blob = new Blob([], { type: "application/pdf" });
    expect(await checkPdfBlob(blob)).toBe("empty");
  });

  test("HTML 에러 페이지(200 OK 로 반환된 경우)는 invalid-format", async () => {
    const blob = new Blob(["<html><body>502 Bad Gateway</body></html>"], {
      type: "text/html",
    });
    expect(await checkPdfBlob(blob)).toBe("invalid-format");
  });

  test("JSON 에러 바디(200 OK 로 반환된 경우)는 invalid-format", async () => {
    const blob = new Blob([JSON.stringify({ message: "Not found" })], {
      type: "application/json",
    });
    expect(await checkPdfBlob(blob)).toBe("invalid-format");
  });

  test("매직바이트만 검사 — Content-Type 은 무시(BE 가 application/pdf 를 안 보내도 통과)", async () => {
    const blob = new Blob(["%PDF-1.4 ..."], { type: "text/plain" });
    expect(await checkPdfBlob(blob)).toBeNull();
  });

  test("%PDF- 앞에 다른 바이트가 섞이면(잘린 응답 등) invalid-format", async () => {
    const blob = new Blob(["\x00\x00%PDF-1.4"], { type: "application/pdf" });
    expect(await checkPdfBlob(blob)).toBe("invalid-format");
  });
});
