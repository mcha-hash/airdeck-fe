import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import reactCompiler from "eslint-plugin-react-compiler";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  {
    plugins: {
      "react-compiler": reactCompiler,
    },
    rules: {
      // 컴파일러 규칙 위반 시 에러로 표시 (혹은 'warn'으로 설정 가능)
      "react-compiler/react-compiler": "error",
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // next.config.ts 의 BUILD_DIST_DIR 로 만드는 격리 빌드(로컬 시각 검증용).
    ".next-verify/**",
  ]),
]);

export default eslintConfig;
