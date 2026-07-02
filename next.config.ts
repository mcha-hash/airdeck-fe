import type { NextConfig } from "next";
import path from "node:path";
import fs from "node:fs";
import withBundleAnalyzer from "@next/bundle-analyzer";

// pdfjs-dist 가 서버 사이드 분석 단계에서 Node native `canvas` 모듈을 import 시도.
// 'use client' 컴포넌트라 실제 서버 실행은 없지만 번들 분석 시 모듈 미해결로 빌드 실패 가능.
// → canvas 를 빈 stub 파일로 alias 처리. Turbopack/webpack 양쪽 동일 효과.
// Next.js 16 기본 Turbopack. webpack fallback (prod build 시 fallback 또는 `--webpack` 플래그)
// 대비해 webpack 설정도 함께 유지.
const emptyStub = path.resolve(__dirname, "src/lib/empty-stub.js");

// package.json 버전 읽기 — JSON import assertion 이슈 회피를 위해 fs 사용
const pkg = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "package.json"), "utf-8"),
) as { version: string };

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    // 빌드(=배포) 시각. What's New 최신 항목에 시각 표기용. 빌드 때 1회 고정.
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  /* config options here */
  output: "standalone",
  // 빌드 산출물 디렉터리. 기본 ".next"(dev·배포 그대로). push 전 검증 빌드를 dev 서버(.next 사용)와
  // 충돌 없이 돌리려고 `BUILD_DIST_DIR=.next-verify npm run build` 처럼 격리 산출 dir 를 지정할 때만 사용.
  distDir: process.env.BUILD_DIST_DIR ?? ".next",
  // React Compiler 는 Babel 플러그인이라 Turbopack(Next 16 dev 기본)이 모든 파일을
  // Babel 로 재변환 → dev 서버 메모리·CPU 폭증. dev 에선 끄고 prod build 에서만 켠다.
  // (build = NODE_ENV=production, dev = development) 프로덕션 최적화는 그대로 유지.
  reactCompiler: process.env.NODE_ENV === "production",
  allowedDevOrigins: ["192.168.0.7"],
  turbopack: {
    resolveAlias: {
      canvas: emptyStub,
    },
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    return config;
  },
};

// 번들 분석기 — `ANALYZE=true npm run build` 시에만 활성(라우트별 청크 트리맵 산출).
// 평시 빌드에는 영향 없음.
const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

export default bundleAnalyzer(nextConfig);
