"use client";

import * as React from "react";
import { useUserSetting } from "@/services/user-settings";

// 사용자 글자 크기 설정(dashboardFontSizePx) 을 앱 전역 텍스트 스케일로 적용한다.
// 기준 14px(=text-sm). globals.css 의 text-* 토큰이 --font-scale 를 곱하므로,
// 루트에 --font-scale 만 주입하면 여백은 그대로 둔 채 모든 텍스트가 비례 확대된다.
const BASE_FONT_PX = 14;

export function FontScaleApplier() {
  const { data } = useUserSetting();
  const px = data?.dashboardFontSizePx;

  React.useEffect(() => {
    const root = document.documentElement;
    if (typeof px === "number" && px > 0) {
      root.style.setProperty("--font-scale", String(px / BASE_FONT_PX));
    } else {
      root.style.removeProperty("--font-scale");
    }
  }, [px]);

  return null;
}
