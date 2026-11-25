import { safePdfFilename, pdfBlobIssueMessage, downloadBlob } from "@/lib/pdf-utils";

// safeUploadFilename → src/lib/__test__/safe-upload-filename.test.ts
// checkPdfBlob → src/lib/__test__/pdf-blob-validation.test.ts
// 본 파일은 나머지 미검증 export(safePdfFilename/pdfBlobIssueMessage/downloadBlob)를 다룬다.

describe("safePdfFilename — FE 생성 PDF 파일명 조립", () => {
  test("scheduleNo 없이 flightDate 만 있으면 prefix_날짜.pdf", () => {
    expect(
      safePdfFilename({ prefix: "fpl", flightDate: "2026-08-05" }),
    ).toBe("fpl_2026-08-05.pdf");
  });

  test("scheduleNo 와 flightDate 모두 없으면 manifest 로 대체", () => {
    expect(safePdfFilename({ prefix: "fpl" })).toBe("fpl_manifest.pdf");
  });

  test("scheduleNo 가 있으면 prefix_스케줄번호_날짜.pdf", () => {
    expect(
      safePdfFilename({ prefix: "fpl", scheduleNo: "SCH-01", flightDate: "2026-08-05" }),
    ).toBe("fpl_SCH-01_2026-08-05.pdf");
  });

  test("suffix 가 있으면 끝에 덧붙는다", () => {
    expect(
      safePdfFilename({
        prefix: "wb",
        scheduleNo: "SCH-01",
        flightDate: "2026-08-05",
        suffix: "manifest",
      }),
    ).toBe("wb_SCH-01_2026-08-05_manifest.pdf");
  });

  test("suffix=0 은 falsy 이지만 빈 문자열이 아니므로 표기된다 (0 리비전 등)", () => {
    expect(
      safePdfFilename({ prefix: "ofp", flightDate: "2026-08-05", suffix: 0 }),
    ).toBe("ofp_2026-08-05_0.pdf");
  });

  test("suffix='' (빈 문자열)은 표기하지 않는다", () => {
    expect(
      safePdfFilename({ prefix: "ofp", flightDate: "2026-08-05", suffix: "" }),
    ).toBe("ofp_2026-08-05.pdf");
  });

  test("scheduleNo·flightDate 의 URL 부적합 문자는 하이픈으로 정리된다", () => {
    expect(
      safePdfFilename({ prefix: "fpl", scheduleNo: "SCH 01/A", flightDate: "2026-08-05" }),
    ).toBe("fpl_SCH-01-A_2026-08-05.pdf");
  });

  // scheduleNo 만 있고 flightDate 가 없으면 빈 세그먼트가 남아 확장자 앞에 트레일링 언더스코어가
  // 생긴다. flightDate 는 BE ScheduleCreateRequest 필수 필드라 호출부 9곳 중 이 조합에 도달하는
  // 경로는 없지만(전수 확인), export 된 공용 유틸이므로 현행 동작을 기록해 둔다.
  test("scheduleNo 만 있고 flightDate 가 없으면 트레일링 구분자가 남는다 (도달 불가 경로)", () => {
    const result = safePdfFilename({ prefix: "fpl", scheduleNo: "SCH-01" });
    expect(result).toBe("fpl_SCH-01_.pdf");
  });
});

describe("pdfBlobIssueMessage — checkPdfBlob 결과 → 사용자 문구 (언어별)", () => {
  afterEach(() => {
    localStorage.removeItem("lang");
  });

  test("lang 미설정(기본 en) 이면 영문 문구", () => {
    localStorage.removeItem("lang");
    expect(pdfBlobIssueMessage("empty")).toBe("The response is empty (0 bytes).");
    expect(pdfBlobIssueMessage("invalid-format")).toBe(
      "Not a valid PDF (missing %PDF- header).",
    );
  });

  test("lang=ko 이면 한글 문구", () => {
    localStorage.setItem("lang", "ko");
    expect(pdfBlobIssueMessage("empty")).toBe("빈 응답입니다 (0 bytes).");
    expect(pdfBlobIssueMessage("invalid-format")).toBe(
      "PDF 형식이 아닙니다 (%PDF- 헤더 없음).",
    );
  });

  test("lang=ja 이면 일본어 문구", () => {
    localStorage.setItem("lang", "ja");
    expect(pdfBlobIssueMessage("empty")).toBe("空のレスポンスです (0 bytes)。");
  });

  test("lang 이 ko/en/ja 외 다른 값이면 en 취급", () => {
    localStorage.setItem("lang", "fr");
    expect(pdfBlobIssueMessage("empty")).toBe("The response is empty (0 bytes).");
  });
});

describe("downloadBlob — Blob 다운로드 트리거", () => {
  let createObjectURL: jest.Mock;
  let revokeObjectURL: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    createObjectURL = jest.fn(() => "blob:mock-url");
    revokeObjectURL = jest.fn();
    // jsdom 은 URL.createObjectURL/revokeObjectURL 미구현
    (URL as unknown as { createObjectURL: jest.Mock }).createObjectURL = createObjectURL;
    (URL as unknown as { revokeObjectURL: jest.Mock }).revokeObjectURL = revokeObjectURL;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("클릭 트리거 후 앵커 엘리먼트를 DOM 에서 제거한다 (잔존 노드 없음)", () => {
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const bodyChildCountBefore = document.body.childElementCount;

    downloadBlob(new Blob(["dummy"]), "report.pdf");

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(document.body.childElementCount).toBe(bodyChildCountBefore);
  });

  test("다운로드 파일명이 앵커 download 속성에 반영된다", () => {
    let capturedFilename: string | undefined;
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      capturedFilename = this.download;
    });

    downloadBlob(new Blob(["dummy"]), "HL1001_2026-08-05.pdf");

    expect(capturedFilename).toBe("HL1001_2026-08-05.pdf");
  });

  test("objectURL 은 1초 뒤 revoke 된다 (즉시 revoke 하면 일부 브라우저에서 다운로드 취소됨)", () => {
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    downloadBlob(new Blob(["dummy"]), "report.pdf");

    expect(revokeObjectURL).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});
