import { usePersistentToastStore } from "@/store/use-persistent-toast-store";

beforeEach(() => {
  usePersistentToastStore.setState({ count: 0 });
});

describe("usePersistentToastStore", () => {
  test("초기값은 0", () => {
    expect(usePersistentToastStore.getState().count).toBe(0);
  });

  test("increment/decrement — 정상 증감", () => {
    const { increment, decrement } = usePersistentToastStore.getState();
    increment();
    increment();
    expect(usePersistentToastStore.getState().count).toBe(2);
    decrement();
    expect(usePersistentToastStore.getState().count).toBe(1);
  });

  test("decrement — 0 미만으로 내려가지 않는다", () => {
    const { decrement } = usePersistentToastStore.getState();
    decrement();
    expect(usePersistentToastStore.getState().count).toBe(0);
  });
});
