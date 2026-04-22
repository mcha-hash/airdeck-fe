import { render, screen } from "@testing-library/react";
import { SkeletonCard } from "../skeleton-card";
import { SkeletonTable } from "../skeleton-table";

describe("SkeletonCard", () => {
  test("count prop 반영", () => {
    const { container } = render(<SkeletonCard count={5} />);
    expect(screen.getByTestId("skeleton-card")).toBeInTheDocument();
    // Card 컴포넌트가 5개 렌더링
    const cards = container.querySelectorAll("[data-testid=\"skeleton-card\"] > div");
    expect(cards.length).toBe(5);
  });
});

describe("SkeletonTable", () => {
  test("rows/columns prop 반영", () => {
    const { container } = render(<SkeletonTable rows={3} columns={4} />);
    expect(screen.getByTestId("skeleton-table")).toBeInTheDocument();
    const bodyRows = container.querySelectorAll("tbody tr");
    expect(bodyRows.length).toBe(3);
    const headerCells = container.querySelectorAll("thead th");
    expect(headerCells.length).toBe(4);
  });
});
