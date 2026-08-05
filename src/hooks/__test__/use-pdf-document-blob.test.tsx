import { act, renderHook, waitFor } from "@testing-library/react";
import { usePdfDocumentBlob } from "../use-pdf-document-blob";
import { apiClient } from "@/lib/api/client";

jest.mock("@/lib/api/client", () => ({
  apiClient: { getBlob: jest.fn() },
}));

const getBlobMock = apiClient.getBlob as jest.Mock;

// jsdom 은 URL.createObjectURL/revokeObjectURL 을 구현하지 않는다.
let objectUrlCounter = 0;
const createObjectURLMock = jest.fn(() => `blob:mock-${++objectUrlCounter}`);
const revokeObjectURLMock = jest.fn();

beforeAll(() => {
  global.URL.createObjectURL = createObjectURLMock;
  global.URL.revokeObjectURL = revokeObjectURLMock;
});

beforeEach(() => {
  getBlobMock.mockReset();
  createObjectURLMock.mockClear();
  revokeObjectURLMock.mockClear();
  objectUrlCounter = 0;
});

function validPdfBlob(content = "%PDF-1.4 fake content"): Blob {
  return new Blob([content], { type: "application/pdf" });
}

/** resolve/reject 를 테스트에서 직접 제어할 수 있는 deferred promise. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("usePdfDocumentBlob", () => {
  test("pdfUrl 이 없으면 아무 것도 요청하지 않고 초기 상태를 반환한다", () => {
    const { result } = renderHook(() => usePdfDocumentBlob(undefined));

    expect(result.current.blobUrl).toBeUndefined();
    expect(result.current.loading).toBe(false);
    expect(result.current.errorMsg).toBeNull();
    expect(getBlobMock).not.toHaveBeenCalled();
  });

  test("성공 흐름: loading → blobUrl 생성 → loading 해제", async () => {
    const d = deferred<Blob>();
    getBlobMock.mockReturnValue(d.promise);

    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    expect(result.current.loading).toBe(true);

    await act(async () => {
      d.resolve(validPdfBlob());
      await d.promise;
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blobUrl).toBe("blob:mock-1");
    expect(result.current.errorMsg).toBeNull();
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
  });

  test("PDF 매직바이트가 없는 응답은 형식 오류로 처리하고 blob URL 을 만들지 않는다", async () => {
    getBlobMock.mockResolvedValue(new Blob(["<html>error</html>"], { type: "text/html" }));

    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blobUrl).toBeUndefined();
    expect(result.current.errorMsg).toContain("PDF");
    expect(createObjectURLMock).not.toHaveBeenCalled();
  });

  test("0바이트 응답은 empty 오류로 처리한다", async () => {
    getBlobMock.mockResolvedValue(new Blob([], { type: "application/pdf" }));

    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blobUrl).toBeUndefined();
    expect(result.current.errorMsg).toMatch(/0 bytes|empty/i);
  });

  test("getBlob 이 reject 되면 errorMsg 를 설정하고 blobUrl 은 비운다", async () => {
    getBlobMock.mockRejectedValue(new Error("network down"));

    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.errorMsg).toBe("network down");
    expect(result.current.blobUrl).toBeUndefined();
  });

  test("AbortError 는 무시하고 상태를 바꾸지 않는다", async () => {
    const abortError = new DOMException("aborted", "AbortError");
    getBlobMock.mockRejectedValue(abortError);

    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    // reject 가 처리될 시간을 준다.
    await act(async () => {
      await Promise.resolve().then(() => Promise.resolve());
    });

    expect(result.current.errorMsg).toBeNull();
  });

  test("[경합] pdfUrl 이 A→B 로 빠르게 바뀌고 A 응답이 B 보다 늦게 도착해도 A 응답이 최신 상태를 덮어쓰지 않는다", async () => {
    const dA = deferred<Blob>();
    const dB = deferred<Blob>();
    getBlobMock.mockImplementation((path: string) => {
      if (path === "/documents/a.pdf") return dA.promise;
      if (path === "/documents/b.pdf") return dB.promise;
      throw new Error("unexpected path " + path);
    });

    const { result, rerender } = renderHook(
      ({ pdfUrl }) => usePdfDocumentBlob(pdfUrl),
      { initialProps: { pdfUrl: "/documents/a.pdf" as string | undefined } }
    );

    rerender({ pdfUrl: "/documents/b.pdf" });

    // B 가 먼저 응답
    await act(async () => {
      dB.resolve(validPdfBlob("%PDF-1.4 B content"));
      await dB.promise;
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const blobUrlAfterB = result.current.blobUrl;
    expect(blobUrlAfterB).toBeDefined();

    // A 가 뒤늦게 응답 — 최신 상태(B)를 덮어쓰면 결함.
    await act(async () => {
      dA.resolve(validPdfBlob("%PDF-1.4 A content"));
      await dA.promise;
    });

    expect(result.current.blobUrl).toBe(blobUrlAfterB);
  });

  test("blob URL 누수: unmount 시 생성된 blob URL 을 revoke 한다", async () => {
    getBlobMock.mockResolvedValue(validPdfBlob());
    const { result, unmount } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    const url = result.current.blobUrl;
    expect(url).toBeDefined();

    unmount();

    expect(revokeObjectURLMock).toHaveBeenCalledWith(url);
  });

  test("blob URL 누수: pdfUrl 이 바뀌면 이전 blob URL 을 revoke 한다", async () => {
    getBlobMock.mockImplementation((path: string) =>
      Promise.resolve(validPdfBlob(`%PDF-1.4 for ${path}`))
    );

    const { result, rerender } = renderHook(
      ({ pdfUrl }) => usePdfDocumentBlob(pdfUrl),
      { initialProps: { pdfUrl: "/documents/a.pdf" } }
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    const firstUrl = result.current.blobUrl;

    await act(async () => {
      rerender({ pdfUrl: "/documents/b.pdf" });
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(revokeObjectURLMock).toHaveBeenCalledWith(firstUrl);
  });

  test("onViewerError 호출 시 errorMsg 를 설정하고 blobUrl 을 비운다", async () => {
    getBlobMock.mockResolvedValue(validPdfBlob());
    const { result } = renderHook(() => usePdfDocumentBlob("/documents/a.pdf"));
    await waitFor(() => expect(result.current.blobUrl).toBeDefined());

    act(() => {
      result.current.onViewerError("react-pdf parse failed");
    });

    expect(result.current.errorMsg).toBe("react-pdf parse failed");
    expect(result.current.blobUrl).toBeUndefined();
  });
});
