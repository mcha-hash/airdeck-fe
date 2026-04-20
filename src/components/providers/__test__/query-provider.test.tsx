import { render, screen, waitFor } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import { QueryProvider } from "@/components/providers/query-provider";

function Consumer() {
  const { data, isSuccess } = useQuery({
    queryKey: ["test-key"],
    queryFn: async () => ({ ok: true, value: 7 }),
  });
  return (
    <div>
      <span data-testid="state">{isSuccess ? "ready" : "pending"}</span>
      <span data-testid="value">{data?.value ?? "-"}</span>
    </div>
  );
}

describe("QueryProvider", () => {
  test("자식 컴포넌트에서 useQuery 가 동작한다", async () => {
    render(
      <QueryProvider>
        <Consumer />
      </QueryProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("state")).toHaveTextContent("ready");
    });
    expect(screen.getByTestId("value")).toHaveTextContent("7");
  });
});
