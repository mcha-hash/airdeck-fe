import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DemoFlowBar } from "@/components/layout/demo-flow-bar";
import { SHORTCUT_EVENTS } from "@/components/layout/keyboard-shortcuts";
import type { Msg, MsgParams } from "@/lib/i18n";

// 라우터/경로/언어만 대체해 DemoFlowBar 의 표시 규칙과 이동 동작을 검증한다.
const pushMock = jest.fn();
let currentPath = "/dashboard";

jest.mock("@/lib/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => currentPath,
}));
jest.mock("@/components/layout/language-provider", () => {
  const { translate } = jest.requireActual("@/lib/i18n");
  return {
    useLanguage: () => ({
      lang: "ko",
      t: (msg: Msg, params?: MsgParams) => translate("ko", msg, params),
    }),
  };
});

/** Shift+D 단축키가 발행하는 이벤트 — KeyboardShortcuts 를 거치지 않고 직접 쏜다. */
function toggle() {
  act(() => {
    window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.demoBar));
  });
}

describe("DemoFlowBar — 시연 흐름 바", () => {
  beforeEach(() => {
    pushMock.mockClear();
    currentPath = "/dashboard";
  });

  it("기본 상태에서는 렌더되지 않는다 (일반 사용자 화면 비노출)", () => {
    render(<DemoFlowBar />);
    expect(screen.queryByTestId("demo-flow-bar")).not.toBeInTheDocument();
  });

  it("토글 이벤트로 열리고 다시 받으면 닫힌다", () => {
    render(<DemoFlowBar />);

    toggle();
    expect(screen.getByTestId("demo-flow-bar")).toBeInTheDocument();

    toggle();
    expect(screen.queryByTestId("demo-flow-bar")).not.toBeInTheDocument();
  });

  it("업무 흐름 7단계를 순서대로 노출한다 (대시보드로 마감)", () => {
    render(<DemoFlowBar />);
    toggle();

    const labels = [
      "전세 운송",
      "운항 스케줄",
      "기단 스케줄",
      "승무원 스케줄",
      "항공고시보 (NOTAM)",
      "운항 문서",
      "대시보드",
    ];
    labels.forEach((label, index) => {
      expect(
        screen.getByRole("button", { name: `${index + 1} ${label}` })
      ).toBeInTheDocument();
    });
  });

  it("단계 버튼을 누르면 해당 경로로 이동한다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    await user.click(screen.getByRole("button", { name: "2 운항 스케줄" }));
    expect(pushMock).toHaveBeenCalledWith("/schedule");
  });

  it("현재 화면에 해당하는 단계만 활성으로 표시한다", () => {
    currentPath = "/notam";
    render(<DemoFlowBar />);
    toggle();

    expect(
      screen.getByRole("button", { name: "5 항공고시보 (NOTAM)" })
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: "7 대시보드" })
    ).not.toHaveAttribute("aria-current");
  });

  it("단계를 누르면 이동과 함께 화면 설명이 뜬다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    expect(screen.queryByTestId("demo-flow-caption")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "6 운항 문서" }));
    expect(screen.getByTestId("demo-flow-caption")).toHaveTextContent(
      "운항에서 만들어진 문서가 종류별로 모입니다"
    );
  });

  it("설명에 단계 위치와 이 화면에서 볼 것을 함께 보여준다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    await user.hover(screen.getByRole("button", { name: "4 승무원 스케줄" }));

    const caption = screen.getByTestId("demo-flow-caption");
    expect(caption).toHaveTextContent("4 / 7");
    expect(caption).toHaveTextContent("동승·중복 자동 검증");
    expect(caption).toHaveTextContent("드래그 편집·맞교환");
    expect(caption).toHaveTextContent("경력 문서 자동 생성");
  });

  // 배지만 보고도 "누르면 화면 위치를 짚어준다"를 알 수 있어야 한다 — 대상이
  // 있는 배지(=target 정의됨)는 모양(알약)과 아이콘으로 구분되고, 대상이
  // 없는 배지는 기존 사각 텍스트 배지 그대로다. 색만으로 가르지 않는다.
  it("위치를 짚어줄 수 있는 배지는 모양(알약)과 아이콘으로 구분된다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    // 운항 문서: "자동 수집·보관"·"PDF 확인·다운로드"는 target 있음,
    // "개정 이력"은 target 없음 — 한 단계 안에서 둘 다 확인할 수 있다.
    await user.click(screen.getByRole("button", { name: "6 운항 문서" }));

    const locatable = screen.getByRole("button", {
      name: "자동 수집·보관",
    });
    expect(locatable.className).toContain("rounded-full");
    expect(locatable.querySelector("svg")).not.toBeNull();

    const notLocatable = screen.getByRole("button", { name: "개정 이력" });
    expect(notLocatable.className).toContain("rounded-md");
    expect(notLocatable.className).not.toContain("rounded-full");
    expect(notLocatable.querySelector("svg")).toBeNull();

    // 대상이 하나도 없는 단계(기단 스케줄)에서는 모든 배지가 사각형·아이콘
    // 없이 남는다.
    await user.click(screen.getByRole("button", { name: "3 기단 스케줄" }));
    const utilisation = screen.getByRole("button", { name: "기체별 가동" });
    expect(utilisation.className).toContain("rounded-md");
    expect(utilisation.querySelector("svg")).toBeNull();
  });

  it("호버하면 이동 없이 설명만 미리 보여준다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    await user.hover(screen.getByRole("button", { name: "5 항공고시보 (NOTAM)" }));
    expect(screen.getByTestId("demo-flow-caption")).toHaveTextContent(
      "항공고시보를 수집해"
    );
    expect(pushMock).not.toHaveBeenCalled();

    await user.unhover(
      screen.getByRole("button", { name: "5 항공고시보 (NOTAM)" })
    );
    expect(screen.queryByTestId("demo-flow-caption")).not.toBeInTheDocument();
  });

  it("설명은 닫기 버튼으로만 사라지고 바는 그대로 남는다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    await user.click(screen.getByRole("button", { name: "1 전세 운송" }));
    await user.click(screen.getByRole("button", { name: "설명 닫기" }));

    expect(screen.queryByTestId("demo-flow-caption")).not.toBeInTheDocument();
    expect(screen.getByTestId("demo-flow-bar")).toBeInTheDocument();
  });

  it("닫기 버튼으로 숨길 수 있다", async () => {
    const user = userEvent.setup();
    render(<DemoFlowBar />);
    toggle();

    await user.click(screen.getByRole("button", { name: "시연 바 닫기" }));
    expect(screen.queryByTestId("demo-flow-bar")).not.toBeInTheDocument();
  });

  // 바를 거치지 않고(LNB·단축키·링크) 옮겨도 설명은 지금 화면을 따라가야 한다.
  it("바 밖에서 화면을 옮겨도 설명이 그 화면 것으로 바뀐다", () => {
    const { rerender } = render(<DemoFlowBar />);
    toggle();
    expect(screen.queryByTestId("demo-flow-caption")).not.toBeInTheDocument();

    currentPath = "/notam";
    rerender(<DemoFlowBar />);

    expect(screen.getByTestId("demo-flow-caption")).toHaveTextContent(
      "항공고시보를 수집해"
    );
  });

  it("7단계에 없는 화면으로 옮기면 설명이 사라진다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DemoFlowBar />);
    toggle();

    await user.click(screen.getByRole("button", { name: "1 전세 운송" }));
    expect(screen.getByTestId("demo-flow-caption")).toBeInTheDocument();
    // 다른 곳으로 이동하려면 마우스가 단계 버튼을 떠난다 — 호버 미리보기부터 해제.
    await user.unhover(screen.getByRole("button", { name: "1 전세 운송" }));

    currentPath = "/resource/fleet";
    rerender(<DemoFlowBar />);

    expect(screen.queryByTestId("demo-flow-caption")).not.toBeInTheDocument();
    expect(screen.getByTestId("demo-flow-bar")).toBeInTheDocument();
  });

  describe("스포트라이트 — 이 화면에서 볼 것 배지", () => {
    // jsdom 은 레이아웃이 없어 getBoundingClientRect 가 항상 0 을 돌려주고, 그러면
    // 오버레이가 구멍 좌표를 못 구해 렌더 자체를 건너뛴다. 대상마다 다른 위치를 주어
    // "다른 배지로 전환됐는지" 까지 좌표로 확인할 수 있게 한다.
    let rectSpy: jest.SpyInstance;
    // scrollIntoView 는 jest.setup.js 가 HTMLElement.prototype 에 no-op 을 심어 두었다.
    // 같은 자리에 목을 걸어야 가려지지 않는다 (Element.prototype 에 걸면 무시된다).
    let scrollIntoViewMock: jest.Mock;
    let originalScrollIntoView: typeof HTMLElement.prototype.scrollIntoView;
    /** 테스트가 직접 심은 스포트라이트 대상 — afterEach 에서 걷어낸다. */
    let mounted: HTMLElement[] = [];

    /** 앱 화면 대신 셀렉터에 걸릴 대상 요소만 최소로 심는다. */
    function mountTarget(attribute: string, value: string) {
      const el = document.createElement("div");
      el.setAttribute(attribute, value);
      document.body.appendChild(el);
      mounted.push(el);
    }

    beforeEach(() => {
      rectSpy = jest
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
          const top =
            this.getAttribute("data-demo-region") === "dashboard-action"
              ? 300
              : 100;
          return {
            top,
            left: 20,
            right: 420,
            bottom: top + 200,
            width: 400,
            height: 200,
            x: 20,
            y: top,
            toJSON: () => ({}),
          } as DOMRect;
        });

      originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
      scrollIntoViewMock = jest.fn();
      HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;
    });

    afterEach(() => {
      rectSpy.mockRestore();
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
      mounted.forEach((el) => el.remove());
      mounted = [];
    });

    it("대상 셀렉터가 없는 배지도 눌러서 설명을 볼 수 있다 (스포트라이트는 안 뜬다)", async () => {
      currentPath = "/fleet-schedule";
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "3 기단 스케줄" }));
      await user.click(screen.getByRole("button", { name: "기체별 가동" }));

      expect(
        screen.getByTestId("demo-flow-point-detail")
      ).toBeInTheDocument();
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
    });

    it("대상이 DOM 에 있고 그 화면에 머무는 단계를 고정하면 배지가 버튼이 된다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));

      expect(
        screen.getByRole("button", { name: "운항 타임라인" })
      ).toHaveAttribute("aria-pressed", "false");
    });

    it("호버 미리보기 중인 배지는 조건이 모두 갖춰져도 버튼이 아니다", async () => {
      // 조건 ②(고정된 설명일 것) 만 단독으로 어긋나게 만든다.
      // 경로는 /notam, 대상 2종은 DOM 에 있고, 고정은 운항 문서(다른 화면)에
      // 두어 항공고시보 배지의 나머지 조건(①③④)은 모두 충족된 상태다.
      currentPath = "/notam";
      mountTarget("data-demo-region", "panel-left");
      mountTarget("data-demo-region", "panel-right");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "6 운항 문서" }));
      await user.hover(
        screen.getByRole("button", { name: "5 항공고시보 (NOTAM)" })
      );

      expect(screen.getByTestId("demo-flow-caption")).toHaveTextContent(
        "항공고시보를 수집해"
      );
      expect(screen.getByText("공항별 수집·조회").tagName).toBe("SPAN");

      // 같은 단계를 클릭으로 고정하면(=호버 미리보기가 아니게 되면) 버튼이 된다.
      await user.click(
        screen.getByRole("button", { name: "5 항공고시보 (NOTAM)" })
      );
      expect(screen.getByRole("button", { name: "공항별 수집·조회" })).toBeVisible();
    });

    it("대상이 있으면 설명이 말풍선으로 가고 카드 하단에는 남지 않는다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));

      expect(
        screen.getByTestId("demo-spotlight-callout")
      ).toHaveTextContent("오늘 예정된 운항이");
      expect(
        screen.queryByTestId("demo-flow-point-detail")
      ).not.toBeInTheDocument();
    });

    it("대상이 DOM 에 없어도 설명은 뜨고 스포트라이트만 생략된다", async () => {
      currentPath = "/dashboard";
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));

      expect(
        screen.getByTestId("demo-flow-point-detail")
      ).toBeInTheDocument();
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
    });

    it("호버로 다른 단계를 넘겨보는 동안에는 설명·스포트라이트를 접어 둔다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      expect(screen.getByTestId("demo-spotlight")).toBeInTheDocument();

      await user.hover(screen.getByRole("button", { name: "1 전세 운송" }));
      expect(
        screen.queryByTestId("demo-flow-point-detail")
      ).not.toBeInTheDocument();
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
    });

    it("배지를 누르면 스포트라이트가 켜지고 대상을 화면 안으로 스크롤한다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));

      const overlay = screen.getByTestId("demo-spotlight");
      expect(overlay).toBeInTheDocument();
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        block: "center",
        behavior: "auto",
      });
      // 대상 rect(top 100) 에 여백 8px 만큼 넓힌 구멍.
      expect(overlay.firstElementChild).toHaveStyle({ top: "92px" });
    });

    it("같은 배지를 다시 누르면 스포트라이트가 꺼진다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      expect(
        screen.getByRole("button", { name: "운항 타임라인" })
      ).toHaveAttribute("aria-pressed", "true");

      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "운항 타임라인" })
      ).toHaveAttribute("aria-pressed", "false");
    });

    it("다른 배지를 누르면 그 대상으로 전환된다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      mountTarget("data-demo-region", "dashboard-action");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      await user.click(screen.getByRole("button", { name: "조치 필요 자동 감지" }));

      const overlay = screen.getByTestId("demo-spotlight");
      expect(overlay).toBeInTheDocument();
      // 구멍이 두 번째 대상(top 300) 위치로 옮겨간다.
      expect(overlay.firstElementChild).toHaveStyle({ top: "292px" });
      expect(
        screen.getByRole("button", { name: "운항 타임라인" })
      ).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: "조치 필요 자동 감지" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
    });

    it("Esc 키로 스포트라이트가 꺼진다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      expect(screen.getByTestId("demo-spotlight")).toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
    });

    it("시연 바를 닫으면 스포트라이트도 함께 사라진다", async () => {
      currentPath = "/dashboard";
      mountTarget("data-demo-region", "dashboard-timeline");
      const user = userEvent.setup();
      render(<DemoFlowBar />);
      toggle();

      await user.click(screen.getByRole("button", { name: "7 대시보드" }));
      await user.click(screen.getByRole("button", { name: "운항 타임라인" }));
      expect(screen.getByTestId("demo-spotlight")).toBeInTheDocument();

      toggle();
      expect(screen.queryByTestId("demo-spotlight")).not.toBeInTheDocument();
    });
  });
});
