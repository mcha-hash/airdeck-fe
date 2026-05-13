import {
  PhotoValidationError,
  validatePhotoFile,
  PHOTO_MAX_BYTES,
} from "../photo";

function makeFile(name: string, size: number, type: string): File {
  // jsdom File 은 size 가 content 길이로 결정됨 — 패딩으로 채워 강제.
  const blob = new Blob([new Uint8Array(size)], { type });
  return new File([blob], name, { type });
}

describe("validatePhotoFile", () => {
  it("image/jpeg 5MB 이하 파일을 허용한다", () => {
    const file = makeFile("ok.jpg", 1024, "image/jpeg");
    expect(() => validatePhotoFile(file)).not.toThrow();
  });

  it("image/png · image/webp 도 허용한다", () => {
    expect(() =>
      validatePhotoFile(makeFile("ok.png", 1024, "image/png"))
    ).not.toThrow();
    expect(() =>
      validatePhotoFile(makeFile("ok.webp", 1024, "image/webp"))
    ).not.toThrow();
  });

  it("미허용 mime 은 PhotoValidationError 를 던진다", () => {
    const file = makeFile("bad.gif", 1024, "image/gif");
    expect(() => validatePhotoFile(file)).toThrow(PhotoValidationError);
  });

  it("PDF 같은 비-이미지도 거부한다", () => {
    const file = makeFile("doc.pdf", 1024, "application/pdf");
    expect(() => validatePhotoFile(file)).toThrow(PhotoValidationError);
  });

  it("5MB 초과는 거부한다", () => {
    const file = makeFile("big.jpg", PHOTO_MAX_BYTES + 1, "image/jpeg");
    expect(() => validatePhotoFile(file)).toThrow(/5MB/);
  });

  it("5MB 정확히 일치는 허용한다", () => {
    const file = makeFile("edge.jpg", PHOTO_MAX_BYTES, "image/jpeg");
    expect(() => validatePhotoFile(file)).not.toThrow();
  });
});
