import {
  ofpKeys,
  fetchOfp,
  createOfp,
  updateOfp,
  deleteOfp,
  validateOfp,
  createOfpPdfPreview,
  fetchOfpPdfPreviewBlob,
  confirmOfpPdf,
  rejectOfp,
} from "@/services/ofp";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteApiMock = jest.fn();
const getBlobMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
    getBlob: (...args: unknown[]) => getBlobMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
  deleteApiMock.mockReset();
  getBlobMock.mockReset();
});

describe("ofpKeys", () => {
  test("계층 구조 — PK=id(UUID), ofpNo 아님", () => {
    expect(ofpKeys.all).toEqual(["ofp"]);
    expect(ofpKeys.detail("ofp-id-1")).toEqual(["ofp", "detail", "ofp-id-1"]);
  });
});

describe("fetchOfp / createOfp / updateOfp / deleteOfp", () => {
  test("fetchOfp — GET /api/v1/ofps/{id}(UUID)", async () => {
    getMock.mockResolvedValue({ id: "ofp-id-1" });
    await fetchOfp("ofp-id-1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/ofps/ofp-id-1");
  });

  test("createOfp — POST /api/v1/ofps, scheduleIds 순서대로 leg 채번 요청", async () => {
    postMock.mockResolvedValue({ id: "ofp-id-1" });
    await createOfp({ scheduleIds: ["s1", "s2"] });
    expect(postMock).toHaveBeenCalledWith("/api/v1/ofps", {
      scheduleIds: ["s1", "s2"],
    });
  });

  test("updateOfp — PUT /api/v1/ofps/{id}", async () => {
    putMock.mockResolvedValue({ id: "ofp-id-1" });
    await updateOfp("ofp-id-1", { scheduleIds: ["s1"] });
    expect(putMock).toHaveBeenCalledWith("/api/v1/ofps/ofp-id-1", {
      scheduleIds: ["s1"],
    });
  });

  test("deleteOfp — DELETE /api/v1/ofps/{id}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteOfp("ofp-id-1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/ofps/ofp-id-1");
  });
});

describe("validateOfp", () => {
  test("POST /api/v1/ofps/validate — dry-run, 저장 endpoint 와 분리", async () => {
    postMock.mockResolvedValue({ valid: true, code: "GROUP_OK" });
    await validateOfp({ scheduleIds: ["s1", "s2"] });
    expect(postMock).toHaveBeenCalledWith("/api/v1/ofps/validate", {
      scheduleIds: ["s1", "s2"],
    });
  });
});

describe("PDF 미리보기·확정·반려 흐름", () => {
  test("createOfpPdfPreview — POST /api/v1/ofps/{ofpId}/pdf, header+legs+results 전송", async () => {
    postMock.mockResolvedValue({
      ofpId: "ofp-id-1",
      previewUrl: "https://airdeck-be.across-system.kr/api/v1/ofps/ofp-id-1/pdf/preview?token=xYz",
      sizeBytes: 100,
    });
    const body = {
      header: {},
      legs: [],
      results: [],
    } as Parameters<typeof createOfpPdfPreview>[1];
    await createOfpPdfPreview("ofp-id-1", body);
    expect(postMock).toHaveBeenCalledWith("/api/v1/ofps/ofp-id-1/pdf", body);
  });

  test("fetchOfpPdfPreviewBlob — 절대 URL 의 previewUrl 에서 path+token 만 추출해 재요청(host 불일치 회피)", async () => {
    getBlobMock.mockResolvedValue(new Blob());
    await fetchOfpPdfPreviewBlob(
      "https://airdeck-be.across-system.kr/api/v1/ofps/ofp-id-1/pdf/preview?token=xYz123"
    );
    expect(getBlobMock).toHaveBeenCalledWith(
      "/api/v1/ofps/ofp-id-1/pdf/preview",
      { query: { token: "xYz123" }, skipErrorToast: true }
    );
  });

  test("fetchOfpPdfPreviewBlob — token 이 없는 previewUrl 은 query 없이 요청", async () => {
    getBlobMock.mockResolvedValue(new Blob());
    await fetchOfpPdfPreviewBlob(
      "https://airdeck-be.across-system.kr/api/v1/ofps/ofp-id-1/pdf/preview"
    );
    expect(getBlobMock).toHaveBeenCalledWith(
      "/api/v1/ofps/ofp-id-1/pdf/preview",
      { query: undefined, skipErrorToast: true }
    );
  });

  test("confirmOfpPdf — POST /pdf/confirm, body = { previewUrl } 만 전달", async () => {
    postMock.mockResolvedValue({ id: "doc-1" });
    await confirmOfpPdf(
      "ofp-id-1",
      "https://airdeck-be.across-system.kr/api/v1/ofps/ofp-id-1/pdf/preview?token=xYz"
    );
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/ofps/ofp-id-1/pdf/confirm",
      { previewUrl: "https://airdeck-be.across-system.kr/api/v1/ofps/ofp-id-1/pdf/preview?token=xYz" }
    );
  });

  test("rejectOfp — POST /pdf/reject, body = { reason } (confirm 과 나란한 별도 endpoint)", async () => {
    postMock.mockResolvedValue({ id: "ofp-id-1", rejectReason: "재검토 필요" });
    await rejectOfp("ofp-id-1", "재검토 필요");
    expect(postMock).toHaveBeenCalledWith("/api/v1/ofps/ofp-id-1/pdf/reject", {
      reason: "재검토 필요",
    });
  });
});
