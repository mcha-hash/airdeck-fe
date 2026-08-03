import {
  settingsKeys,
  fetchSettings,
  updateSetting,
  resetSingleSetting,
  resetAllSettings,
  exportSettings,
  importSettings,
  fetchRestartPending,
} from "@/services/settings";

const getMock = jest.fn();
const putMock = jest.fn();
const postMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn(),
  },
}));

describe("settingsKeys (key factory)", () => {
  test("scope 별 계층 키", () => {
    expect(settingsKeys.all).toEqual(["settings"]);
    expect(settingsKeys.scope("SERVER")).toEqual(["settings", "SERVER"]);
    expect(settingsKeys.list("SERVER")).toEqual(["settings", "SERVER", "list"]);
    expect(settingsKeys.list("FRONT")).toEqual(["settings", "FRONT", "list"]);
    expect(settingsKeys.grouped("SERVER")).toEqual([
      "settings",
      "SERVER",
      "grouped",
    ]);
    expect(settingsKeys.restart("FRONT")).toEqual([
      "settings",
      "FRONT",
      "restart-pending",
    ]);
  });
});

describe("settings service functions — SERVER scope", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
    postMock.mockReset();
  });

  test("fetchSettings: GET /api/v1/server-settings", async () => {
    getMock.mockResolvedValue([
      { settingKey: "auth.timeout", settingValue: "30", category: "AUTH" },
    ]);

    const result = await fetchSettings("SERVER");

    expect(getMock).toHaveBeenCalledWith("/api/v1/server-settings", {
      skipErrorToast: undefined,
    });
    expect(result[0].settingKey).toBe("auth.timeout");
  });

  test("updateSetting: PUT /api/v1/server-settings/{key}", async () => {
    const body = { settingValue: "60" };
    putMock.mockResolvedValue({ settingKey: "auth.timeout", settingValue: "60" });

    const result = await updateSetting("SERVER", "auth.timeout", body);

    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/server-settings/auth.timeout",
      body,
    );
    expect(result.settingValue).toBe("60");
  });

  test("resetSingleSetting: POST /api/v1/server-settings/{key}/reset", async () => {
    postMock.mockResolvedValue({ settingKey: "auth.timeout", settingValue: "30" });

    await resetSingleSetting("SERVER", "auth.timeout");

    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/server-settings/auth.timeout/reset",
      undefined,
    );
  });

  test("resetAllSettings: POST /api/v1/server-settings/reset", async () => {
    postMock.mockResolvedValue(undefined);

    await resetAllSettings("SERVER");

    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/server-settings/reset",
      undefined,
    );
  });

  test("exportSettings: GET /api/v1/server-settings/export", async () => {
    getMock.mockResolvedValue({ "auth.timeout": "30" });

    const result = await exportSettings("SERVER");

    expect(getMock).toHaveBeenCalledWith("/api/v1/server-settings/export");
    expect(result["auth.timeout"]).toBe("30");
  });

  test("importSettings: POST /api/v1/server-settings/import", async () => {
    const body = { "auth.timeout": "60" };
    postMock.mockResolvedValue(undefined);

    await importSettings("SERVER", body);

    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/server-settings/import",
      body,
    );
  });

  test("fetchRestartPending: GET /api/v1/server-settings/restart-pending", async () => {
    getMock.mockResolvedValue(true);

    const result = await fetchRestartPending("SERVER");

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/server-settings/restart-pending",
    );
    expect(result).toBe(true);
  });
});

describe("settings service functions — FRONT scope", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
    postMock.mockReset();
  });

  test("FRONT scope 는 frontend-settings 로 라우팅", async () => {
    getMock.mockResolvedValue([]);

    await fetchSettings("FRONT");

    expect(getMock).toHaveBeenCalledWith("/api/v1/frontend-settings", {
      skipErrorToast: undefined,
    });
  });

  test("skipErrorToast 옵션이 apiClient 로 전달된다 — 대시보드 곁다리 조회용", async () => {
    getMock.mockResolvedValue([]);

    await fetchSettings("SERVER", { skipErrorToast: true });

    expect(getMock).toHaveBeenCalledWith("/api/v1/server-settings", {
      skipErrorToast: true,
    });
  });
});
