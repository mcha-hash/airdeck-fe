import type { components, paths } from "@/types/api";

describe("generated OpenAPI types", () => {
  test("components / paths 타입을 import 할 수 있다", () => {
    const p: paths | undefined = undefined;
    const s: components["schemas"] | undefined = undefined;
    expect(p).toBeUndefined();
    expect(s).toBeUndefined();
  });
});
