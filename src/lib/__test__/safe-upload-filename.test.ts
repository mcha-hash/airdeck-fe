import { safeUploadFilename } from "@/lib/pdf-utils";

// BE 가 업로드 파일명 문자를 검증한다 — 한글 파일명이면 400
// "파일명에 허용되지 않는 문자가 포함되어 있습니다" 로 거부된다(2026-07-30 실측).
describe("safeUploadFilename", () => {
  const FALLBACK = "operating-limitations_HL1001";

  test("이미 안전한 이름은 건드리지 않는다", () => {
    expect(safeUploadFilename("HL1001_2026-07-30.pdf", FALLBACK)).toBe(
      "HL1001_2026-07-30.pdf",
    );
    expect(safeUploadFilename("scan.v2.pdf", FALLBACK)).toBe("scan.v2.pdf");
  });

  test("한글이 섞이면 살아남은 ASCII 부분을 쓴다", () => {
    expect(safeUploadFilename("운용한계지정서_HL1001.pdf", FALLBACK)).toBe(
      "HL1001.pdf",
    );
  });

  test("공백·괄호도 정리된다", () => {
    expect(safeUploadFilename("scan (1).pdf", FALLBACK)).toBe("scan-1.pdf");
  });

  test("건질 ASCII 가 없으면 fallback 이름으로 대체", () => {
    expect(safeUploadFilename("스캔본.pdf", FALLBACK)).toBe(`${FALLBACK}.pdf`);
    expect(safeUploadFilename("운용한계지정서.pdf", FALLBACK)).toBe(
      `${FALLBACK}.pdf`,
    );
  });

  test("확장자 없으면 pdf 로 채운다", () => {
    expect(safeUploadFilename("문서", FALLBACK)).toBe(`${FALLBACK}.pdf`);
  });

  test("확장자는 소문자로 정규화", () => {
    expect(safeUploadFilename("REPORT.PDF", FALLBACK)).toBe("REPORT.pdf");
  });

  test("멱등 — 이미 변환된 이름을 다시 넣어도 그대로 (서비스 계층 2중 적용 대비)", () => {
    const once = safeUploadFilename("운용한계지정서_HL1001.pdf", FALLBACK);
    expect(safeUploadFilename(once, FALLBACK)).toBe(once);

    const fallen = safeUploadFilename("스캔본.pdf", FALLBACK);
    expect(safeUploadFilename(fallen, FALLBACK)).toBe(fallen);
  });

  test("경로 구분자·상위 경로 문자는 남지 않는다", () => {
    const r = safeUploadFilename("../../etc/passwd.pdf", FALLBACK);
    expect(r).not.toContain("/");
    expect(r).not.toContain("..");
  });
});
