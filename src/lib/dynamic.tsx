// 무거운 컴포넌트(PDF 뷰어·지도·차트) 코드분할 헬퍼.
// React.lazy 는 default export 만 받으므로 named export 를 감싸고, 로딩 중에는 `loading` 을 보여준다.
import {
  lazy,
  Suspense,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function dynamic<C extends ComponentType<any>>(
  loader: () => Promise<C>,
  options: { loading?: () => ReactNode } = {},
) {
  const LazyComponent = lazy(() => loader().then((c) => ({ default: c })));
  return function DynamicComponent(props: ComponentProps<C>) {
    return (
      <Suspense fallback={options.loading?.() ?? null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}
