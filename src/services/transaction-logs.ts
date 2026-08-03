import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type TransactionLog = components["schemas"]["TransactionLog"];
export type TransactionAction = NonNullable<TransactionLog["action"]>;

const BASE = "/api/v1/system/transaction-logs";

export interface TransactionLogSearchParams {
  userId?: string;
  endpoint?: string;
  action?: TransactionAction;
  from?: string;
  to?: string;
}

export interface TransactionLogHistoryParams {
  endpoint: string;
  targetId: string;
  action?: TransactionAction;
  userId?: string;
}

export const transactionLogKeys = {
  all: ["transaction-log"] as const,
  lists: () => [...transactionLogKeys.all, "list"] as const,
  list: (params: TransactionLogSearchParams) =>
    [...transactionLogKeys.lists(), params] as const,
  histories: () => [...transactionLogKeys.all, "history"] as const,
  history: (params: TransactionLogHistoryParams) =>
    [...transactionLogKeys.histories(), params] as const,
  endpoints: () => [...transactionLogKeys.all, "endpoints"] as const,
};

function compactQuery(
  params: Record<string, string | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") out[k] = v;
  }
  return out;
}

export async function fetchTransactionLogList(
  params: TransactionLogSearchParams = {}
): Promise<TransactionLog[]> {
  const raw = await apiClient.get<unknown>(BASE, {
    query: compactQuery({
      userId: params.userId,
      endpoint: params.endpoint,
      action: params.action,
      from: params.from,
      to: params.to,
    }),
  });
  if (Array.isArray(raw)) return raw as TransactionLog[];
  if (
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as { content?: unknown }).content)
  ) {
    return (raw as { content: TransactionLog[] }).content;
  }
  return [];
}

export async function fetchTransactionLogHistory(
  params: TransactionLogHistoryParams,
  /**
   * 도메인 화면에 이력을 곁들여 보여줄 때는 조회 실패가 화면의 주 기능이 아니므로
   * 토스트를 띄우지 않고 조용히 넘긴다(권한 부족 403 등). 로그 전용 화면은 기본값 유지.
   */
  options?: { skipErrorToast?: boolean }
): Promise<TransactionLog[]> {
  const raw = await apiClient.get<unknown>(`${BASE}/history`, {
    query: compactQuery({
      endpoint: params.endpoint,
      targetId: params.targetId,
      action: params.action,
      userId: params.userId,
    }),
    skipErrorToast: options?.skipErrorToast,
  });
  return Array.isArray(raw) ? (raw as TransactionLog[]) : [];
}

export async function fetchTransactionLogEndpoints(): Promise<string[]> {
  const raw = await apiClient.get<unknown>(`${BASE}/endpoints`);
  return Array.isArray(raw) ? (raw as string[]) : [];
}

export function useTransactionLogList(params: TransactionLogSearchParams) {
  return useQuery<TransactionLog[]>({
    queryKey: transactionLogKeys.list(params),
    queryFn: () => fetchTransactionLogList(params),
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

export function useTransactionLogHistory(
  params: TransactionLogHistoryParams | null,
  options?: { skipErrorToast?: boolean }
) {
  return useQuery<TransactionLog[]>({
    queryKey: transactionLogKeys.history(
      params ?? { endpoint: "", targetId: "" }
    ),
    queryFn: () =>
      fetchTransactionLogHistory(params as TransactionLogHistoryParams, options),
    enabled: Boolean(params?.endpoint && params?.targetId),
  });
}

export function useTransactionLogEndpoints() {
  return useQuery<string[]>({
    queryKey: transactionLogKeys.endpoints(),
    queryFn: fetchTransactionLogEndpoints,
    staleTime: 60_000,
  });
}
