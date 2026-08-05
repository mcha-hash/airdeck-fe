import { useWhatsNewStore } from "@/store/use-whats-new-store";

const STORAGE_KEY = "airdeck.whatsnew.lastSeenVersion";

beforeEach(() => {
  useWhatsNewStore.setState({ open: false, hasUnseen: false });
  localStorage.clear();
  process.env.NEXT_PUBLIC_APP_VERSION = "";
});

describe("useWhatsNewStore", () => {
  test("sync — 현재 버전이 없으면 hasUnseen 은 false", () => {
    useWhatsNewStore.getState().sync();
    expect(useWhatsNewStore.getState().hasUnseen).toBe(false);
  });

  test("sync — 현재 버전이 있고 lastSeen 과 다르면 hasUnseen 은 true", () => {
    process.env.NEXT_PUBLIC_APP_VERSION = "1.2.0";
    useWhatsNewStore.getState().sync();
    expect(useWhatsNewStore.getState().hasUnseen).toBe(true);
  });

  test("sync — lastSeen 이 현재 버전과 같으면 hasUnseen 은 false", () => {
    process.env.NEXT_PUBLIC_APP_VERSION = "1.2.0";
    localStorage.setItem(STORAGE_KEY, "1.2.0");
    useWhatsNewStore.getState().sync();
    expect(useWhatsNewStore.getState().hasUnseen).toBe(false);
  });

  test("openDialog — open 을 true 로 전환", () => {
    useWhatsNewStore.getState().openDialog();
    expect(useWhatsNewStore.getState().open).toBe(true);
  });

  test("dismiss — 현재 버전을 lastSeen 으로 저장하고 open/hasUnseen 을 false 로 되돌린다", () => {
    process.env.NEXT_PUBLIC_APP_VERSION = "1.2.0";
    useWhatsNewStore.setState({ open: true, hasUnseen: true });
    useWhatsNewStore.getState().dismiss();
    const s = useWhatsNewStore.getState();
    expect(s.open).toBe(false);
    expect(s.hasUnseen).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("1.2.0");
  });

  test("dismiss → sync 연속 호출 — 저장된 버전과 동일하면 재확인 시 hasUnseen 이 다시 true 로 돌아오지 않는다", () => {
    process.env.NEXT_PUBLIC_APP_VERSION = "1.2.0";
    useWhatsNewStore.getState().sync();
    expect(useWhatsNewStore.getState().hasUnseen).toBe(true);
    useWhatsNewStore.getState().dismiss();
    useWhatsNewStore.getState().sync();
    expect(useWhatsNewStore.getState().hasUnseen).toBe(false);
  });
});
