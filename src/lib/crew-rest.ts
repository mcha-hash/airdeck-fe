// 승무원 근무 후 최소 휴식시간(분). 현재는 운항 종료 후 일괄 12h 고정값.
//
// 시각화(타임라인 휴식 블록)와 드래그/스왑 충돌 검사가 모두 이 단일 소스를
// 참조해야 "보이는 휴식"과 "막히는 휴식"이 어긋나지 않는다.
//
// TODO(BE): 비행근무시간 길이에 따른 누진 테이블 + 연결편(trip) 단위 산출로
//   대체 예정. BE 가 trip 별 restStart/restEnd 를 내려주면 이 고정값 사용처를
//   그 값으로 교체한다. (마지막 편 engineOff+30m 부터 누진 휴식)
export const REST_MINUTES = 720;
export const REST_HOURS = REST_MINUTES / 60;
