/* eslint-disable @typescript-eslint/no-require-imports */
const nextJest = require("next/jest.js");

const createJestConfig = nextJest({
  dir: "./",
});

/** @type {import('jest').Config} */
const config = {
  testEnvironment: "jest-environment-jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^mapbox-gl$": "<rootDir>/jest/mocks/mapbox-gl.js",
    "^mapbox-gl/dist/mapbox-gl\\.css$": "<rootDir>/jest/mocks/empty-style.js",
  },
  testMatch: ["**/__test__/**/*.test.(ts|tsx)"],
};

module.exports = createJestConfig(config);
