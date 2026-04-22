import {
  settingsKeys,
  fetchSettingsList,
  fetchSettingDetail,
  updateSetting,
} from "@/services/settings";

const getMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn(),
  },
}));

describe("settingsKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(settingsKeys.all).toEqual(["app-setting"]);
    expect(settingsKeys.lists()).toEqual(["app-setting", "list"]);
    expect(settingsKeys.list()).toEqual(["app-setting", "list"]);
    expect(settingsKeys.details()).toEqual(["app-setting", "detail"]);
    expect(settingsKeys.detail("site.title")).toEqual([
      "app-setting",
      "detail",
      "site.title",
    ]);
  });
});

describe("settings service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  test("fetchSettingsList: GET /api/v1/app-settings, 배열 반환", async () => {
    getMock.mockResolvedValue([
      { settingKey: "site.title", settingValue: "AirDeck", category: "General" },
    ]);

    const result = await fetchSettingsList();

    expect(getMock).toHaveBeenCalledWith("/api/v1/app-settings");
    expect(result[0].settingKey).toBe("site.title");
  });

  test("fetchSettingDetail: GET /api/v1/app-settings/{key}", async () => {
    getMock.mockResolvedValue({
      settingKey: "site.title",
      settingValue: "AirDeck",
    });

    const result = await fetchSettingDetail("site.title");

    expect(getMock).toHaveBeenCalledWith("/api/v1/app-settings/site.title");
    expect(result.settingKey).toBe("site.title");
  });

  test("updateSetting: PUT /api/v1/app-settings/{key}, body 전달", async () => {
    const body = { settingKey: "site.title", settingValue: "NewTitle" };
    putMock.mockResolvedValue({ settingKey: "site.title", settingValue: "NewTitle" });

    const result = await updateSetting("site.title", body);

    expect(putMock).toHaveBeenCalledWith("/api/v1/app-settings/site.title", body);
    expect(result.settingValue).toBe("NewTitle");
  });
});
