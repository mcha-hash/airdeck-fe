import {
  userSettingsKeys,
  fetchUserSetting,
  updateUserSetting,
} from "@/services/user-settings";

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

describe("userSettingsKeys (key factory)", () => {
  test("계층 구조", () => {
    expect(userSettingsKeys.all).toEqual(["user-setting"]);
    expect(userSettingsKeys.detail()).toEqual(["user-setting", "detail"]);
  });
});

describe("user-settings service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  test("fetchUserSetting: GET /api/v1/user-settings (단건 조회)", async () => {
    getMock.mockResolvedValue({
      userId: "u1",
      displayTheme: "dark",
      timezone: "Asia/Seoul",
    });

    const result = await fetchUserSetting();

    expect(getMock).toHaveBeenCalledWith("/api/v1/user-settings");
    expect(result.displayTheme).toBe("dark");
  });

  test("updateUserSetting: PUT /api/v1/user-settings (partial update)", async () => {
    const body = { displayTheme: "light", listPageSize: 50 };
    putMock.mockResolvedValue({
      userId: "u1",
      displayTheme: "light",
      listPageSize: 50,
    });

    const result = await updateUserSetting(body);

    expect(putMock).toHaveBeenCalledWith("/api/v1/user-settings", body);
    expect(result.listPageSize).toBe(50);
  });
});
