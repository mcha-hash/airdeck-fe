import React from "react";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { StatusBadge } from "../status-badge";
import { SCHEDULE_STATUS, FLEET_STATUS, PASSENGER_STATUS } from "@/lib/status";

describe("StatusBadge", () => {
  it("정의된 value의 label을 렌더한다", () => {
    renderWithProviders(<StatusBadge config={SCHEDULE_STATUS} value="CONFIRMED" />);
    expect(screen.getByText("CONFIRMED")).toBeInTheDocument();
  });

  it("lowercase 입력도 내부 정규화로 UPPERCASE label 을 렌더한다", () => {
    renderWithProviders(<StatusBadge config={SCHEDULE_STATUS} value="confirmed" />);
    expect(screen.getByText("CONFIRMED")).toBeInTheDocument();
  });

  it("아이콘이 있는 config는 svg 엘리먼트를 렌더한다", () => {
    const { container } = renderWithProviders(
      <StatusBadge config={FLEET_STATUS} value="AVAILABLE" />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("아이콘이 있는 config에서 label도 함께 렌더한다", () => {
    renderWithProviders(<StatusBadge config={PASSENGER_STATUS} value="ACTIVE" />);
    expect(screen.getByText("ACTIVE")).toBeInTheDocument();
  });

  it("미정의 value는 value 문자열 그대로 렌더한다", () => {
    renderWithProviders(<StatusBadge config={SCHEDULE_STATUS} value="custom-status" />);
    expect(screen.getByText("custom-status")).toBeInTheDocument();
  });

  it("color className이 badge에 적용된다", () => {
    const { container } = renderWithProviders(
      <StatusBadge config={SCHEDULE_STATUS} value="CONFIRMED" />
    );
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("bg-blue-500/10");
  });
});
