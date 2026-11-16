/** @type {import('jest').Config} */
const config = {
  testEnvironment: "jest-environment-jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  transform: {
    // 타입체크는 `tsc --noEmit`(npm run build) 가 담당 → 테스트는 변환만(isolatedModules).
    "^.+\\.(t|j)sx?$": [
      "ts-jest",
      {
        tsconfig: {
          jsx: "react-jsx",
          module: "commonjs",
          esModuleInterop: true,
          allowJs: true,
          isolatedModules: true,
        },
        diagnostics: false,
      },
    ],
  },
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^mapbox-gl$": "<rootDir>/jest/mocks/mapbox-gl.js",
    "^mapbox-gl/dist/mapbox-gl\\.css$": "<rootDir>/jest/mocks/empty-style.js",
    "\\.css$": "<rootDir>/jest/mocks/empty-style.js",
  },
  testMatch: ["**/__test__/**/*.test.(ts|tsx)"],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
};

module.exports = config;
