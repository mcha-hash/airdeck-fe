/**
 * WbManifestCalculator — PAX Select 버그 회귀 방지 테스트
 *
 * Root Cause (확정):
 *   <SelectValue>{paxFwd.toString()}</SelectValue> children 을 직접 전달하면
 *   Radix `onValueNodeHasChildrenChange(true)` 가 context 에 설정되어
 *   내부 value text 동기화 메커니즘이 우회된다.
 *   React Compiler 환경에서 이 children 이 memo 최적화되면 state 변경 후
 *   re-render 에서 SelectValue 가 업데이트되지 않아 trigger 에 항상 "0" 이 표시된다.
 *
 * 수정: <SelectValue /> (children 없음) — Radix 가 value prop 기반으로 자동 표시
 */

import React from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { WbManifestCalculator } from "@/components/documentation/wb/wb-manifest-calculator";
import type { WeightBalance } from "@/services/weight-balance";

// ─── 외부 의존성 Mock ───────────────────────────────────────────────────────

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("@/lib/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

// 비행일 미지정 시 계산기가 "오늘" 로 하계(75 kg/인)·동계(77 kg/인)를 판정하므로,
// 실행 날짜에 따라 결과가 바뀌지 않도록 오늘을 고정한다. 기본은 하계.
let mockToday = "2026-07-15";
jest.mock("@/lib/tz", () => ({
  ...jest.requireActual("@/lib/tz"),
  todayInTz: () => mockToday,
}));

// ─── API Mock 기본값 ───────────────────────────────────────────────────────

function setupDefaultMocks() {
  getMock.mockImplementation((url: string) => {
    if (url.includes("/api/v1/operational-schedules")) {
      return Promise.resolve([]);
    }
    if (url.includes("/api/v1/weight-balances")) {
      return Promise.reject(
        Object.assign(new Error("Not Found"), { status: 404 })
      );
    }
    if (url.includes("/api/v1/documents")) {
      return Promise.resolve([]);
    }
    return Promise.resolve([]);
  });
  postMock.mockResolvedValue({ id: "wb-1", version: 1, load: {} });
  putMock.mockResolvedValue({ id: "wb-1", version: 1, load: {} });
}

// ─── 헬퍼 ─────────────────────────────────────────────────────────────────

/**
 * Inputs 카드 안의 특정 PAX number input 을 찾아 값을 입력한다.
 * Label 텍스트는 "PAX FWD (0~4)" 형태이므로 정규식으로 매칭.
 * Radix Select 의 controlled-value race issue 회피를 위해 number Input 으로 통일.
 */
async function selectPaxValue(
  user: ReturnType<typeof userEvent.setup>,
  paxLabelPrefix: "PAX FWD" | "PAX MID" | "PAX AFT",
  value: string
) {
  let targetLabel: HTMLElement | null = null;
  for (const el of Array.from(document.querySelectorAll("label"))) {
    if (el.textContent?.includes(paxLabelPrefix)) {
      targetLabel = el as HTMLElement;
      break;
    }
  }

  if (!targetLabel) {
    throw new Error(`Label with text "${paxLabelPrefix}" not found`);
  }

  const container = targetLabel.closest("div") ?? targetLabel.parentElement!;
  const input = within(container as HTMLElement).getByRole("spinbutton");

  await user.clear(input);
  await user.type(input, value);
}

/** PAX 입력 input 의 현재 값을 읽는다. */
function getPaxInputValue(
  paxLabelPrefix: "PAX FWD" | "PAX MID" | "PAX AFT",
): string {
  const label = Array.from(document.querySelectorAll("label")).find((el) =>
    el.textContent?.includes(paxLabelPrefix),
  );
  if (!label) throw new Error(`Label "${paxLabelPrefix}" not found`);
  const container = label.closest("div") ?? label.parentElement!;
  const input = within(container as HTMLElement).getByRole("spinbutton");
  return (input as HTMLInputElement).value;
}

/**
 * W&B Results 테이블에서 특정 행을 찾는다.
 * key 에 매칭되는 label ("PAX FWD", "PAX MID" 등) 을 포함하는 행.
 */
function getResultRow(labelSubstring: string): HTMLElement {
  const rows = screen.getAllByRole("row");
  const matching = rows.filter((r) =>
    r.textContent?.includes(labelSubstring)
  );
  if (matching.length === 0) {
    throw new Error(`Result row with "${labelSubstring}" not found`);
  }
  // 테이블 행 중 td 가 있는 것 (thead tr 제외)
  const bodyRows = matching.filter((r) =>
    r.querySelectorAll("td").length > 0
  );
  return bodyRows[0] ?? matching[0];
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("WbManifestCalculator — PAX Select 동작", () => {
  beforeEach(() => {
    mockToday = "2026-07-15";
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupDefaultMocks();
  });

  // ── 케이스 1: mount 시 PAX FWD trigger 가 "0" 으로 표시된다 ──────────────
  test("mount 시 PAX FWD 트리거가 '0' 으로 표시된다", async () => {
    renderWithProviders(<WbManifestCalculator />);

    // Inputs 카드 렌더 대기
    await waitFor(() => {
      expect(
        document.querySelector('label[data-slot="label"]')
      ).toBeInTheDocument();
    });

    // PAX FWD label 찾기
    const paxFwdLabel = Array.from(document.querySelectorAll("label")).find(
      (el) => el.textContent?.includes("PAX FWD")
    );
    expect(paxFwdLabel).toBeTruthy();

    const container =
      paxFwdLabel!.closest("div") ?? paxFwdLabel!.parentElement!;
    const trigger = within(container as HTMLElement).getByRole("spinbutton");

    // 초기값 "0" 표시 확인
    expect(trigger).toHaveValue(0);
  });

  // ── 케이스 2: PAX FWD 에서 "3" 선택 → trigger "3", Results Count=3, Weight=225.0 ──
  test("PAX FWD 에서 3 선택 시 trigger 가 3 으로 바뀌고 Results 에 Count=3, Weight=225.0 이 나온다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD")
        )
      ).toBe(true)
    );

    await selectPaxValue(user, "PAX FWD", "3");

    // trigger 표시 확인
    const paxFwdLabel = Array.from(document.querySelectorAll("label")).find(
      (el) => el.textContent?.includes("PAX FWD")
    )!;
    const container =
      paxFwdLabel.closest("div") ?? paxFwdLabel.parentElement!;
    const trigger = within(container as HTMLElement).getByRole("spinbutton");

    await waitFor(() => expect(trigger).toHaveValue(3));

    // W&B Results 테이블 PAX FWD 행 — Count=3, Weight=225.0 (하계 75 kg/인)
    // 테이블이 렌더되면 모든 행이 포함됨
    await waitFor(() => {
      const paxFwdRow = getResultRow("PAX FWD");
      const cells = within(paxFwdRow).getAllByRole("cell");
      // cells[1] = Count, cells[2] = Weight KG
      expect(cells[1]).toHaveTextContent("3");
      expect(cells[2]).toHaveTextContent("225.0");
    });
  });

  // ── 케이스 3: PAX MID 에서 "1" 선택 → trigger "1", Results Count=1, Weight=75.0 ──
  test("PAX MID 에서 1 선택 시 Results 에 Count=1, Weight=75.0 이 나온다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX MID")
        )
      ).toBe(true)
    );

    await selectPaxValue(user, "PAX MID", "1");

    const paxMidLabel = Array.from(document.querySelectorAll("label")).find(
      (el) => el.textContent?.includes("PAX MID")
    )!;
    const container =
      paxMidLabel.closest("div") ?? paxMidLabel.parentElement!;
    const trigger = within(container as HTMLElement).getByRole("spinbutton");

    await waitFor(() => expect(trigger).toHaveValue(1));

    await waitFor(() => {
      const paxMidRow = getResultRow("PAX MID");
      const cells = within(paxMidRow).getAllByRole("cell");
      expect(cells[1]).toHaveTextContent("1");
      expect(cells[2]).toHaveTextContent("75.0");
    });
  });

  // ── 케이스 4: PAX AFT 에서 "2" 선택 → trigger "2", Results Count=2, Weight=150.0 ──
  test("PAX AFT 에서 2 선택 시 Results 에 Count=2, Weight=150.0 이 나온다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX AFT")
        )
      ).toBe(true)
    );

    await selectPaxValue(user, "PAX AFT", "2");

    const paxAftLabel = Array.from(document.querySelectorAll("label")).find(
      (el) => el.textContent?.includes("PAX AFT")
    )!;
    const container =
      paxAftLabel.closest("div") ?? paxAftLabel.parentElement!;
    const trigger = within(container as HTMLElement).getByRole("spinbutton");

    await waitFor(() => expect(trigger).toHaveValue(2));

    await waitFor(() => {
      const paxAftRow = getResultRow("PAX AFT");
      const cells = within(paxAftRow).getAllByRole("cell");
      expect(cells[1]).toHaveTextContent("2");
      expect(cells[2]).toHaveTextContent("150.0");
    });
  });

  // ── 케이스 4-1: 동계(11~4월)엔 77 kg/인 — PAX FWD 3 → Weight=231.0 ──
  test("동계에 PAX FWD 에서 3 선택 시 Results 에 Count=3, Weight=231.0 이 나온다", async () => {
    mockToday = "2026-12-09";
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD")
        )
      ).toBe(true)
    );

    await selectPaxValue(user, "PAX FWD", "3");

    await waitFor(() => {
      const paxFwdRow = getResultRow("PAX FWD");
      const cells = within(paxFwdRow).getAllByRole("cell");
      expect(cells[1]).toHaveTextContent("3");
      expect(cells[2]).toHaveTextContent("231.0");
    });
  });

  // ── 케이스 5: Baggage 입력 시 Results 에 반영된다 ─────────────────────────
  test("Baggage 입력 시 Inputs 에 표시되고 Results 에도 반영된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    // Baggage label 탐색
    await waitFor(() => {
      const labels = Array.from(document.querySelectorAll("label"));
      expect(
        labels.some((el) => el.textContent?.includes("Baggage") || el.textContent?.includes("수하물"))
      ).toBe(true);
    });

    // Baggage input (max=200 인 number input)
    const baggageInput = document.querySelector(
      'input[type="number"][max="200"]'
    ) as HTMLInputElement;
    expect(baggageInput).toBeTruthy();

    await user.clear(baggageInput!);
    await user.type(baggageInput!, "80");

    // Results 에 Baggage = 80.0 반영
    await waitFor(() => {
      const baggageRow = getResultRow("Baggage") ?? getResultRow("수하물");
      expect(baggageRow).toHaveTextContent("80.0");
    });
  });

  // ── 케이스 7: 처음 mount 시 selectedWb 있으면 paxZones 즉시 trigger 에 표시 ─
  // ScheduleWbTab 이 key={selectedWb.id} 로 force remount 하는 시나리오를 재현.
  // rerender 로 prop swap 하는 케이스 6 은 이미-mount 된 Radix 를 테스트하는 반면,
  // 이 케이스는 selectedWb 가 있는 상태로 최초 mount 되었을 때 trigger 가 올바른 값을
  // 즉시 표시하는지 검증한다 (mount race 시나리오의 진짜 재현).
  test("처음 mount 시 selectedWb 가 있으면 paxZones 가 즉시 trigger 에 표시된다", async () => {
    const wb = {
      id: "wb-mount-race",
      version: 2,
      load: {
        fuelKg: 500,
        baggageKg: 100,
        paxZones: [
          { zone: "fwd", count: 2 },
          { zone: "mid", count: 1 },
          { zone: "aft", count: 3 },
        ],
      },
    } as unknown as WeightBalance;

    renderWithProviders(<WbManifestCalculator selectedWb={wb} />);

    // PAX Select 가 렌더될 때까지 대기
    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD")
        )
      ).toBe(true)
    );

    const findTrigger = (labelText: string) => {
      const label = Array.from(document.querySelectorAll("label")).find(
        (el) => el.textContent?.includes(labelText)
      )!;
      const container = label.closest("div") ?? label.parentElement!;
      return within(container as HTMLElement).getByRole("spinbutton");
    };

    // mount 직후 trigger 가 hydrate 된 값을 표시해야 한다
    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(1));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(3));

    // Fuel input 도 500 으로 hydrate 되었는지 확인
    await waitFor(() => {
      const allInputs = Array.from(
        document.querySelectorAll<HTMLInputElement>('input[type="number"]')
      );
      const fuelInput = allInputs.find((el) => el.value === "500");
      expect(fuelInput).toBeTruthy();
    });
  });

  // ── 케이스 6: selectedWb 변경 시 Fuel/Baggage + paxZones 모두 hydrate ─────
  test("selectedWb 가 변경되면 load.fuelKg / baggageKg / paxZones 가 모두 입력에 hydrate 된다", async () => {
    // response 측 paxZones 의 swagger 타입이 generic Record 라 cast 우회.
    const wbV1 = {
      id: "wb-v1",
      version: 1,
      load: {
        fuelKg: 800,
        baggageKg: 120,
        paxZones: [
          { zone: "fwd", count: 2 },
          { zone: "mid", count: 1 },
          { zone: "aft", count: 3 },
        ],
      },
    } as unknown as WeightBalance;

    const { rerender } = renderWithProviders(
      <WbManifestCalculator selectedWb={undefined} />
    );

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD")
        )
      ).toBe(true)
    );

    // selectedWb 주입 (새 버전 선택)
    rerender(<WbManifestCalculator selectedWb={wbV1} />);

    // PAX FWD / MID / AFT trigger 가 zone count 로 hydrate 되었는지 확인
    const findTrigger = (labelText: string) => {
      const label = Array.from(document.querySelectorAll("label")).find(
        (el) => el.textContent?.includes(labelText)
      )!;
      const container = label.closest("div") ?? label.parentElement!;
      return within(container as HTMLElement).getByRole("spinbutton");
    };

    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(1));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(3));

    // Fuel input 이 800 으로 hydrate 되었는지 확인
    await waitFor(() => {
      const allInputs = Array.from(
        document.querySelectorAll<HTMLInputElement>('input[type="number"]')
      );
      const fuelInput = allInputs.find((el) => el.value === "800");
      expect(fuelInput).toBeTruthy();
    });
  });
});

// ─── variant 전환 시 clamp + FWD→MID 재배치 ─────────────────────────────────
// 기본 variant HL9609-11: seats = { fwd:4, mid:3, aft:4 }
// 6석 VIP HL9698-6:      seats = { fwd:0, mid:2, aft:4 }
describe("WbManifestCalculator — variant 전환 clamp + FWD→MID 재배치", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupDefaultMocks();
  });

  const findTrigger = (labelText: string) => {
    const label = Array.from(document.querySelectorAll("label")).find((el) =>
      el.textContent?.includes(labelText),
    )!;
    const container = label.closest("div") ?? label.parentElement!;
    return within(container as HTMLElement).getByRole("spinbutton");
  };

  // HL9609(11석) → HL9610(11석): 좌석 동일, clamp no-op → 값 보존
  test("11석→11석 전환 시 입력값이 그대로 보존된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD"),
        ),
      ).toBe(true),
    );

    // HL9609(11석) 에서 FWD=2, MID=1, AFT=3 입력
    await selectPaxValue(user, "PAX FWD", "2");
    await selectPaxValue(user, "PAX MID", "1");
    await selectPaxValue(user, "PAX AFT", "3");

    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(1));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(3));

    // HL9610(11석) 탭으로 전환
    const hl9610Tab = screen.getByRole("tab", { name: /HL9610/i });
    await user.click(hl9610Tab);

    // 11석→11석: 값 그대로 보존
    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(1));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(3));
  });

  // HL9609(11석, FWD=2) → HL9698(6석 VIP, FWD 0석): FWD 2명 → MID 빈자리로 이동
  test("11석→6석 VIP 전환 시 FWD 인원이 MID 빈자리로 이동된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD"),
        ),
      ).toBe(true),
    );

    // HL9609(11석): FWD=2, MID=1, AFT=3 입력
    await selectPaxValue(user, "PAX FWD", "2");
    await selectPaxValue(user, "PAX MID", "1");
    await selectPaxValue(user, "PAX AFT", "3");

    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));

    // HL9698(6석 VIP, FWD=0, MID=2, AFT=4) 탭으로 전환
    const hl9698Tab = screen.getByRole("tab", { name: /HL9698/i });
    await user.click(hl9698Tab);

    // 6석 VIP 는 PAX FWD 입력 필드가 숨겨지므로 MID/AFT 만 확인.
    // FWD 2명 → MID 빈자리(2-1=1)로 1명 이동, 나머지 1명 버림.
    // MID: clamp(1,2)=1, +1(이동) = 2
    // AFT: clamp(3,4) = 3
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(3));
  });

  // FWD 초과분이 MID 용량을 넘을 때 — 넘치는 만큼만 버림
  test("FWD 초과분이 MID 빈자리보다 많으면 넘치는 만큼 버린다 (AFT 로 흘리지 않음)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WbManifestCalculator />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD"),
        ),
      ).toBe(true),
    );

    // HL9609(11석): FWD=4(최대), MID=2, AFT=1 입력
    // 6석 VIP 전환 후: FWD 4명 초과 → MID 빈자리(2-2=0) → 이동 0명, 전부 버림.
    await selectPaxValue(user, "PAX FWD", "4");
    await selectPaxValue(user, "PAX MID", "2");
    await selectPaxValue(user, "PAX AFT", "1");

    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(4));

    const hl9698Tab = screen.getByRole("tab", { name: /HL9698/i });
    await user.click(hl9698Tab);

    // MID: clamp(2,2)=2, 빈자리 0 → FWD 초과분 전부 버림 → 여전히 2
    // AFT: clamp(1,4) = 1
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(1));
  });
});

// ─── PAX cabinZone 자동 분배 ────────────────────────────────────────────────
// selectedWb 가 없을 때, scheduleId 의 승객 cabinZone(FWD/MID/AFT) 을 그대로 존에 반영하고
// 미지정(cabinZone=null) 승객만 잔여 좌석에 fwd→mid→aft 순차 분배하는지 검증.
// 기본 variant(HL9609-11) seats = { fwd:4, mid:3, aft:4 }.
describe("WbManifestCalculator — PAX cabinZone 존 자동 분배", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    postMock.mockResolvedValue({ id: "wb-1", version: 1, load: {} });
    putMock.mockResolvedValue({ id: "wb-1", version: 1, load: {} });
  });

  function mockPassengers(
    passengers: Array<{
      passengerId: string;
      cabinZone?: "FWD" | "MID" | "AFT" | null;
      boardingStatus?: string;
    }>,
  ) {
    getMock.mockImplementation((url: string) => {
      if (url.includes("/passengers")) {
        return Promise.resolve(
          passengers.map((p, i) => ({
            passengerName: `pax-${i}`,
            baggageWeight: 0,
            ...p,
          })),
        );
      }
      if (url.includes("/api/v1/weight-balances")) {
        return Promise.reject(
          Object.assign(new Error("Not Found"), { status: 404 }),
        );
      }
      // operational-schedules 목록, documents 등
      return Promise.resolve([]);
    });
  }

  const findTrigger = (labelText: string) => {
    const label = Array.from(document.querySelectorAll("label")).find((el) =>
      el.textContent?.includes(labelText),
    )!;
    const container = label.closest("div") ?? label.parentElement!;
    return within(container as HTMLElement).getByRole("spinbutton");
  };

  test("지정 존(FWD/AFT)은 그대로 반영되고 미지정 승객만 잔여 좌석에 순차 분배된다", async () => {
    // 활성 4명: FWD×1, AFT×2, 미지정×1. + NO_SHOW(AFT)×1 은 제외.
    // counts → fwd:1, aft:2, unassigned:1
    // 미지정 1명은 fwd 잔여(4-1)에 채워져 → fwd:2, mid:0, aft:2
    mockPassengers([
      { passengerId: "p1", cabinZone: "FWD", boardingStatus: "BOARDED" },
      { passengerId: "p2", cabinZone: "AFT", boardingStatus: "BOARDED" },
      { passengerId: "p3", cabinZone: "AFT", boardingStatus: "BOARDED" },
      { passengerId: "p4", cabinZone: null, boardingStatus: "BOARDED" },
      { passengerId: "p5", cabinZone: "AFT", boardingStatus: "NO_SHOW" },
    ]);

    renderWithProviders(<WbManifestCalculator initialScheduleId="sch-1" />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD"),
        ),
      ).toBe(true),
    );

    // 지정 AFT 2명이 순차분배(전부 fwd)로 뭉개지지 않고 그대로 존중되어야 한다.
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(0));
  });

  test("승객 전원 cabinZone 미지정이면 fwd→mid→aft 순차 분배된다(하위 호환)", async () => {
    // 활성 6명 전부 미지정 → 순차 분배: fwd:4, mid:2, aft:0
    mockPassengers(
      Array.from({ length: 6 }, (_, i) => ({
        passengerId: `p${i}`,
        cabinZone: null,
        boardingStatus: "BOARDED",
      })),
    );

    renderWithProviders(<WbManifestCalculator initialScheduleId="sch-2" />);

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll("label")).some((el) =>
          el.textContent?.includes("PAX FWD"),
        ),
      ).toBe(true),
    );

    await waitFor(() => expect(findTrigger("PAX FWD")).toHaveValue(4));
    await waitFor(() => expect(findTrigger("PAX MID")).toHaveValue(2));
    await waitFor(() => expect(findTrigger("PAX AFT")).toHaveValue(0));
  });
});
