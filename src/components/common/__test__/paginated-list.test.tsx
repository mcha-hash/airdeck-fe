import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { PaginatedList } from "../paginated-list";

describe("PaginatedList", () => {
  const items = Array.from({ length: 45 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }));
  const renderItem = (item: { id: string; label: string }) => (
    <div data-testid={`row-${item.id}`}>{item.label}</div>
  );

  test("렌더링 및 페이지 상태 표시", () => {
    renderWithProviders(
      <PaginatedList items={items} renderItem={renderItem} pageSize={20} />
    );
    expect(screen.getByTestId("paginated-list-status").textContent).toBe("1 / 3");
    expect(screen.getByTestId("row-i0")).toBeInTheDocument();
    expect(screen.getByTestId("row-i19")).toBeInTheDocument();
    expect(screen.queryByTestId("row-i20")).toBeNull();
  });

  test("Next 클릭으로 다음 페이지 이동", () => {
    renderWithProviders(
      <PaginatedList items={items} renderItem={renderItem} pageSize={20} />
    );
    fireEvent.click(screen.getByTestId("paginated-list-next"));
    expect(screen.getByTestId("paginated-list-status").textContent).toBe("2 / 3");
    expect(screen.getByTestId("row-i20")).toBeInTheDocument();
    expect(screen.queryByTestId("row-i0")).toBeNull();
  });

  test("빈 items 는 emptyMessage 렌더", () => {
    renderWithProviders(
      <PaginatedList
        items={[]}
        renderItem={renderItem}
        emptyMessage={<div data-testid="empty">No data</div>}
      />
    );
    expect(screen.getByTestId("empty")).toBeInTheDocument();
    expect(screen.queryByTestId("paginated-list")).toBeNull();
  });

  test("단일 페이지 시 pager 미노출", () => {
    renderWithProviders(
      <PaginatedList
        items={items.slice(0, 5)}
        renderItem={renderItem}
        pageSize={20}
      />
    );
    expect(screen.queryByTestId("paginated-list-pager")).toBeNull();
  });
});
