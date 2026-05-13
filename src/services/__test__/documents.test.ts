import {
  documentsKeys,
  fetchDocumentSingle,
  fetchDocumentList,
  fetchDocumentGlobalList,
  getDocumentFileUrl,
} from "@/services/documents";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
});

describe("documentsKeys", () => {
  test("type 과 key 가 모두 캐시 키에 포함", () => {
    expect(documentsKeys.list("wb", "s1")).toEqual([
      "documents",
      "wb",
      "list",
      "s1",
    ]);
    expect(documentsKeys.list("wb", "s1")).not.toEqual(
      documentsKeys.list("fpl", "s1")
    );
    expect(documentsKeys.list("wb", "s1")).not.toEqual(
      documentsKeys.list("wb", "s2")
    );
  });

  test("single 키 — version 미지정 시 'latest', 지정 시 숫자", () => {
    expect(documentsKeys.single("wb", "s1")).toEqual([
      "documents",
      "wb",
      "single",
      "s1",
      "latest",
    ]);
    expect(documentsKeys.single("wb", "s1", 3)).toEqual([
      "documents",
      "wb",
      "single",
      "s1",
      3,
    ]);
  });
});

describe("fetchDocumentSingle", () => {
  test("최신 (version 미지정) — query 없이 호출, skipErrorToast", async () => {
    getMock.mockResolvedValue({ id: "d1", revision: 3 });
    await fetchDocumentSingle("wb", "s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/documents/wb/s1", {
      query: undefined,
      skipErrorToast: true,
    });
  });

  test("특정 version — ?version=N", async () => {
    getMock.mockResolvedValue({ id: "d1", revision: 2 });
    await fetchDocumentSingle("wb", "s1", 2);
    expect(getMock).toHaveBeenCalledWith("/api/v1/documents/wb/s1", {
      query: { version: 2 },
      skipErrorToast: true,
    });
  });
});

describe("fetchDocumentList", () => {
  test("scheduleId 의 모든 revision (revision DESC)", async () => {
    getMock.mockResolvedValue([
      { id: "d2", revision: 2 },
      { id: "d1", revision: 1 },
    ]);
    const r = await fetchDocumentList("wb", "s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/documents/wb/s1/list");
    expect(r).toHaveLength(2);
  });

  test("daily-flight-log 는 date key", async () => {
    getMock.mockResolvedValue([]);
    await fetchDocumentList("daily-flight-log", "2026-05-24");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/daily-flight-log/2026-05-24/list"
    );
  });
});

describe("fetchDocumentGlobalList", () => {
  test("전사 list — /documents/{type}/list", async () => {
    getMock.mockResolvedValue([]);
    await fetchDocumentGlobalList("fpl");
    expect(getMock).toHaveBeenCalledWith("/api/v1/documents/fpl/list");
  });
});

describe("getDocumentFileUrl", () => {
  test("base + path + version", () => {
    const url = getDocumentFileUrl("wb", "s1");
    expect(url).toMatch(/\/api\/v1\/documents\/wb\/s1\/file$/);

    const versioned = getDocumentFileUrl("wb", "s1", 2);
    expect(versioned).toMatch(/\/api\/v1\/documents\/wb\/s1\/file\?version=2$/);
  });
});
