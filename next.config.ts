import type { NextConfig } from "next";
import path from "node:path";

// pdfjs-dist 가 서버 사이드 분석 단계에서 Node native `canvas` 모듈을 import 시도.
// 'use client' 컴포넌트라 실제 서버 실행은 없지만 번들 분석 시 모듈 미해결로 빌드 실패 가능.
// → canvas 를 빈 stub 파일로 alias 처리. Turbopack/webpack 양쪽 동일 효과.
// Next.js 16 기본 Turbopack. webpack fallback (prod build 시 fallback 또는 `--webpack` 플래그)
// 대비해 webpack 설정도 함께 유지.
const emptyStub = path.resolve(__dirname, "src/lib/empty-stub.js");

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  reactCompiler: true,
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

export default nextConfig;
