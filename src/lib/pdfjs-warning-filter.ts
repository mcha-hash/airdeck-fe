// react-pdf 의 <Document> 는 PDF 로드 실패 시 onLoadError prop 을 호출하기 *전에* 내부적으로
// `warning` 패키지로 먼저 console.error 를 찍는다 (node_modules/react-pdf/dist/Document.js:
// `function onLoadError() { warning(false, pdfError.toString()); onLoadErrorProps?.(pdfError); }`).
// Next.js dev 오버레이가 이 console.error 를 React 19 owner-stack 기반 "Console Error" 카드로
// 전체 화면에 띄워, 우리 onLoadError 콜백이 이미 friendly fallback UI 를 정상 렌더하고 있음에도
// 마치 처리되지 않은 크래시처럼 보이게 한다 (dev 전용 — prod 빌드는 이 오버레이 자체가 없다).
//
// pdf.js 의 알려진 "로드 실패" 예외 클래스명만 화이트리스트로 걸러낸다. 무관한 console.error 는
// 그대로 통과시켜 실제 버그를 가리지 않는다.
const KNOWN_PDFJS_LOAD_EXCEPTIONS = [
  "InvalidPDFException",
  "MissingPDFException",
  "UnexpectedResponseException",
  "UnknownErrorException",
  "PasswordException",
];

const PATTERN = new RegExp(`^Warning: (${KNOWN_PDFJS_LOAD_EXCEPTIONS.join("|")}):`);

/** react-pdf 의 `warning` 패키지가 찍는, PDF 로드 실패 관련 console.error 메시지인지 판별. */
export function isKnownPdfjsLoadWarning(message: unknown): boolean {
  return typeof message === "string" && PATTERN.test(message);
}
