/* eslint-disable @typescript-eslint/no-require-imports */
require("@testing-library/jest-dom");

// TextEncoder/TextDecoder — jsdom 미구현. react-router 가 모듈 로드 시 사용.
if (typeof globalThis.TextEncoder === "undefined") {
  const { TextEncoder, TextDecoder } = require("node:util");
  Object.assign(globalThis, { TextEncoder, TextDecoder });
}

// window.matchMedia mock — jsdom 미구현. useIsMobileView 등 미디어 쿼리 훅이 사용.
// matches: false → window.innerWidth 기반 판별은 별도로 innerWidth 를 설정.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}
// innerWidth 기본값 1024px (데스크톱) — useIsMobileView(768px 기준)가 false 를 반환해
// 테스트가 데스크톱 뷰모드로 동작하도록 한다.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: 1024,
  });
}

// Radix UI Select/Popover 등이 jsdom 에서 Pointer Events API 를 필요로 함.
// jsdom 이 미구현이므로 no-op polyfill 을 추가한다.
if (typeof window !== "undefined") {
  if (!window.HTMLElement.prototype.hasPointerCapture) {
    window.HTMLElement.prototype.hasPointerCapture = () => false;
  }
  if (!window.HTMLElement.prototype.setPointerCapture) {
    window.HTMLElement.prototype.setPointerCapture = () => {};
  }
  if (!window.HTMLElement.prototype.releasePointerCapture) {
    window.HTMLElement.prototype.releasePointerCapture = () => {};
  }
  // Radix Select 가 scrollIntoView 를 호출하나 jsdom 미구현
  if (!window.HTMLElement.prototype.scrollIntoView) {
    window.HTMLElement.prototype.scrollIntoView = () => {};
  }
  // ResizeObserver mock (recharts 등)
  if (typeof window.ResizeObserver === "undefined") {
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
}
