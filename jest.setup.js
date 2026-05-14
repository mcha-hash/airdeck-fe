/* eslint-disable @typescript-eslint/no-require-imports */
require("@testing-library/jest-dom");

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
