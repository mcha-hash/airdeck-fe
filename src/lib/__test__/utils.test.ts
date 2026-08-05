import { cn } from "../utils";

describe("cn — clsx + tailwind-merge 클래스명 병합", () => {
  test("일반 문자열들은 공백으로 합쳐진다", () => {
    expect(cn("block", "text-sm")).toBe("block text-sm");
  });

  test("falsy 값(false/null/undefined)은 무시된다", () => {
    expect(cn("block", false && "hidden", null, undefined, "text-sm")).toBe(
      "block text-sm",
    );
  });

  test("같은 Tailwind 속성이 충돌하면 마지막 클래스가 이긴다 (twMerge)", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
  });

  test("서로 다른 속성이면 둘 다 유지된다", () => {
    expect(cn("p-2", "text-red-500")).toBe("p-2 text-red-500");
  });

  test("조건부 객체 표기(clsx object syntax)를 지원한다", () => {
    expect(cn({ block: true, hidden: false })).toBe("block");
  });

  test("배열 인자도 평탄화하여 병합한다", () => {
    expect(cn(["p-2", "text-sm"], "font-bold")).toBe("p-2 text-sm font-bold");
  });

  test("인자가 없으면 빈 문자열", () => {
    expect(cn()).toBe("");
  });

  test("나중 인자의 border 색상 클래스가 앞선 border 색상 클래스를 덮어쓴다 (className prop 오버라이드 패턴)", () => {
    // 컴포넌트 기본 클래스 뒤에 호출부 className 을 이어붙이는 실제 사용 패턴.
    // border(폭)와 border-input/border-destructive(색상)는 서로 다른 그룹이라 폭 유틸은 유지되고,
    // 색상 유틸끼리만 충돌해 마지막 것이 이긴다.
    const base = "border border-input bg-transparent";
    const override = "border-destructive";
    expect(cn(base, override)).toBe("border bg-transparent border-destructive");
  });
});
