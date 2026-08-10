"use client";

import * as React from "react";
import { useUserSetting } from "@/services/user-settings";
import { useTheme } from "@/components/layout/theme-provider";

// 사용자 테마 설정(displayTheme) 을 실제 화면에 적용한다.
// FontScaleApplier 와 같은 이유로 인증 영역((main)/layout) 에서만 마운트한다
// — 로그인 페이지에서 /user-settings 를 호출하면 401 이다.
//
// 권위값은 사용자 설정이고 localStorage 는 FOUC 방지 캐시일 뿐이다(theme-provider 참조).
// "system" 은 OS 다크모드 설정을 따르며, OS 설정이 바뀌면 새로고침 없이 즉시 반영된다.

export function ThemeApplier() {
  const { data } = useUserSetting();
  const { setTheme } = useTheme();
  const preference = data?.displayTheme;

  React.useEffect(() => {
    if (preference === "light" || preference === "dark") {
      setTheme(preference);
      return;
    }
    // 미설정이거나 알 수 없는 값이면 건드리지 않는다(캐시된 테마 유지).
    if (preference !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setTheme(mq.matches ? "dark" : "light");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [preference, setTheme]);

  return null;
}
