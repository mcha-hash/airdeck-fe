// 라우팅 훅 단일 진입점 (react-router 기반).
// 컴포넌트는 react-router 를 직접 import 하지 않고 여기를 쓴다 → 테스트는
// jest.mock("@/lib/navigation") 한 곳만 모킹하면 된다.
import { useMemo } from "react";
import {
  useLocation,
  useNavigate,
  useSearchParams as useRouterSearchParams,
} from "react-router";

export function useRouter() {
  const navigate = useNavigate();
  // effect deps 에 router 를 넣는 곳(auth-provider 등)이 있어 참조 안정성이 필요하다.
  return useMemo(
    () => ({
      push: (href: string) => navigate(href),
      replace: (href: string) => navigate(href, { replace: true }),
    }),
    [navigate],
  );
}

export function usePathname(): string {
  return useLocation().pathname;
}

export function useSearchParams(): URLSearchParams {
  return useRouterSearchParams()[0];
}
