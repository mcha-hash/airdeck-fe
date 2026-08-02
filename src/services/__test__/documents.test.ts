import {
  documentsKeys,
  fetchDocumentSingle,
  fetchDocumentList,
  fetchDocumentGlobalList,
  getDocumentFileUrl,
  getDocumentKeyField,
  isEmployeeNoDocument,
  isRegistrationNoDocument,
  isHeliportCodeDocument,
  uploadDocument,
  type DocumentType,
} from "@/services/documents";

const getMock = jest.fn();
const requestMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
  },
  request: (...args: unknown[]) => requestMock(...args),
}));

beforeEach(() => {
  getMock.mockReset();
  requestMock.mockReset();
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

// sync-api 2026-07-30 — 기단 문서 4종 + 헬리포트 문서 1종 추가로 PK 축이 6종이 됐다.
// 업로드 query param 이름이 이 매핑에서 나오므로(BE @RequestParam) 잘못되면 400 이 된다.
describe("getDocumentKeyField — PK 축 매핑", () => {
  test("registrationNo 축 — 기단 문서 6종", () => {
    const regTypes: DocumentType[] = [
      "logbook",
      "airworthiness-certificate",
      "operating-limitations",
      "noise-certificate",
      "registration-certificate",
      "radio-station-license",
    ];
    for (const type of regTypes) {
      expect(getDocumentKeyField(type)).toBe("registrationNo");
      expect(isRegistrationNoDocument(type)).toBe(true);
      expect(isHeliportCodeDocument(type)).toBe(false);
    }
  });

  test("heliportCode 축 — 장외 이착륙장 허가 (신규)", () => {
    expect(getDocumentKeyField("off-airport-landing-permit")).toBe("heliportCode");
    expect(isHeliportCodeDocument("off-airport-landing-permit")).toBe(true);
    expect(isRegistrationNoDocument("off-airport-landing-permit")).toBe(false);
    expect(isEmployeeNoDocument("off-airport-landing-permit")).toBe(false);
  });

  test("기존 축은 그대로 — 회귀 방지", () => {
    expect(getDocumentKeyField("daily-flight-log")).toBe("date");
    expect(getDocumentKeyField("ofp")).toBe("ofpId");
    expect(getDocumentKeyField("flight-career-certificate")).toBe("employeeNo");
    expect(getDocumentKeyField("fpl")).toBe("scheduleId");
    expect(getDocumentKeyField("wb")).toBe("scheduleId");
    expect(getDocumentKeyField("takeoff-landing-permit")).toBe("scheduleId");
  });
});

describe("uploadDocument — PK 는 query param", () => {
  test("장외 이착륙장 허가는 heliportCode 로 전달", async () => {
    requestMock.mockResolvedValue({ id: "d1" });
    const file = new File(["x"], "permit.pdf", { type: "application/pdf" });
    await uploadDocument("off-airport-landing-permit", "RKSS", file);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/documents/off-airport-landing-permit",
      expect.objectContaining({
        method: "POST",
        query: { heliportCode: "RKSS" },
      }),
    );
  });

  test("신규 기단 문서는 registrationNo 로 전달", async () => {
    requestMock.mockResolvedValue({ id: "d2" });
    const file = new File(["x"], "noise.pdf", { type: "application/pdf" });
    await uploadDocument("noise-certificate", "HL9201", file);

    expect(requestMock).toHaveBeenCalledWith(
      "/api/v1/documents/noise-certificate",
      expect.objectContaining({ query: { registrationNo: "HL9201" } }),
    );
  });
});

describe("신규 문서 타입 경로", () => {
  test("전사 list 경로가 type segment 를 그대로 사용", async () => {
    getMock.mockResolvedValue([]);
    await fetchDocumentGlobalList("off-airport-landing-permit");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/off-airport-landing-permit/list",
    );
  });

  test("단건 조회 — heliportCode 를 key 로", async () => {
    getMock.mockResolvedValue({ id: "d1" });
    await fetchDocumentSingle("off-airport-landing-permit", "RKSS");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/off-airport-landing-permit/RKSS",
      { query: undefined, skipErrorToast: true },
    );
  });
});
