import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import reactCompiler from "eslint-plugin-react-compiler";

const eslintConfig = defineConfig([
  ...tseslint.configs.recommended,

  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.jest },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-compiler": reactCompiler,
    },
    rules: {
      // 기존 eslint-config-next 와 동일한 hooks 규칙 수준.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      // 컴파일러 규칙 위반 시 에러로 표시 (혹은 'warn'으로 설정 가능)
      "react-compiler/react-compiler": "error",
    },
  },

  globalIgnores([
    "dist/**",
    "coverage/**",
    "e2e/report/**",
    "e2e/results/**",
  ]),
]);

export default eslintConfig;
