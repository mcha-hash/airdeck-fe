import {
  fileMetadataKeys,
  fetchFileMetadataByEntity,
  uploadFileMetadata,
  deleteFileMetadata,
  getFileDownloadUrl,
} from "@/services/file-metadata";

const getMock = jest.fn();
const postMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  deleteApiMock.mockReset();
});

describe("fileMetadataKeys", () => {
  test("계층 구조 — entityType 과 entityId 둘 다 키에 포함", () => {
    expect(fileMetadataKeys.byEntity("FPL", "s1")).toEqual([
      "file-metadata",
      "by-entity",
      "FPL",
      "s1",
    ]);
    // 다른 entityType / entityId 는 다른 키
    expect(fileMetadataKeys.byEntity("FPL", "s1")).not.toEqual(
      fileMetadataKeys.byEntity("WB", "s1")
    );
    expect(fileMetadataKeys.byEntity("FPL", "s1")).not.toEqual(
      fileMetadataKeys.byEntity("FPL", "s2")
    );
  });
});

describe("fetchFileMetadataByEntity", () => {
  test("GET /documents/fpl/{entityId}/list (documents endpoint 로 마이그레이션)", async () => {
    getMock.mockResolvedValue([{ id: "f1", originalFilename: "test.pdf" }]);
    const r = await fetchFileMetadataByEntity("FPL", "s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/documents/fpl/s1/list");
    expect(r).toHaveLength(1);
  });
});

describe("uploadFileMetadata", () => {
  test("POST multipart FormData — documents/{type}?scheduleId=...", async () => {
    postMock.mockResolvedValue({ id: "f1", originalFilename: "test.pdf" });
    const file = new File(["pdf-content"], "test.pdf", {
      type: "application/pdf",
    });
    const r = await uploadFileMetadata({
      entityType: "FPL",
      entityId: "s1",
      file,
    });
    expect(postMock).toHaveBeenCalledTimes(1);
    const [path, body, init] = postMock.mock.calls[0];
    expect(path).toBe("/api/v1/documents/fpl");
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("file")).toBe(file);
    expect(init).toEqual({ query: { scheduleId: "s1" } });
    expect(r.id).toBe("f1");
  });
});

describe("deleteFileMetadata", () => {
  test("DELETE /documents/fpl/{scheduleId} (scheduleId 기준 soft delete)", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteFileMetadata("s1", "FPL");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/documents/fpl/s1");
  });
});

describe("getFileDownloadUrl", () => {
  test("documents/{type}/{key}/file 경로 포함", () => {
    const url = getFileDownloadUrl("s1", "FPL");
    expect(url).toMatch(/\/api\/v1\/documents\/fpl\/s1\/file$/);
  });
});
