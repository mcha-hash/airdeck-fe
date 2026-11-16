import type { Ref } from "react";
import { Link as RouterLink, type LinkProps as RouterLinkProps } from "react-router";

// 내부 페이지 링크. 호출부는 `href` 로 경로를 넘긴다 (react-router 의 `to` 로 전달).
export type LinkProps = Omit<RouterLinkProps, "to"> & {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
};

export default function Link({ href, ...rest }: LinkProps) {
  return <RouterLink to={href} {...rest} />;
}
