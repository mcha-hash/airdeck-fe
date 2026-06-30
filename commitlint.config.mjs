// Conventional Commits 검증 설정 (commitlint) + czg 한국어 프롬프트.
// 본 파일은 ESM(.mjs)이며, package.json 에 "type" 필드가 없어도 항상 ESM 으로 로드된다.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // 한국어 subject 허용 (대소문자 케이스 검사 비활성)
    'subject-case': [0],
    // 헤더 최대 길이 완화 (한국어 + 영문 혼용 대비)
    'header-max-length': [2, 'always', 100],
  },
  // czg 프롬프트 (한국어). czg 가 본 파일의 prompt 를 읽으므로 별도 .czrc 불필요.
  prompt: {
    allowCustomScopes: true,
    upperCaseSubject: false,
    messages: {
      type: '커밋 유형을 선택하세요:',
      scope: '변경 범위를 선택하세요(선택):',
      customScope: '변경 범위를 입력하세요:',
      subject: '변경 내용을 간결하게 적어주세요:\n',
      body: '자세한 변경 설명을 적어주세요(선택). "|" 로 줄바꿈:\n',
      breaking: 'BREAKING CHANGE(호환성 깨짐) 내용을 적어주세요(선택):\n',
      footerPrefixesSelect: '이슈 연관 유형을 선택하세요(선택):',
      customFooterPrefix: '이슈 접두사를 입력하세요:',
      footer: '관련 이슈를 적어주세요. 예) #31, #34(선택):\n',
      generatingByAI: 'AI 로 커밋 메시지 생성 중...',
      generatedSelectByAI: 'AI 가 생성한 커밋 메시지를 선택하세요:',
      confirmCommit: '위 커밋 메시지로 진행할까요?',
    },
    types: [
      { value: 'feat', name: 'feat:     새로운 기능', emoji: ':sparkles:' },
      { value: 'fix', name: 'fix:      버그 수정', emoji: ':bug:' },
      { value: 'docs', name: 'docs:     문서', emoji: ':memo:' },
      { value: 'style', name: 'style:    스타일(포매팅 등)', emoji: ':lipstick:' },
      { value: 'refactor', name: 'refactor: 리팩토링', emoji: ':recycle:' },
      { value: 'perf', name: 'perf:     성능 개선', emoji: ':zap:' },
      { value: 'test', name: 'test:     테스트', emoji: ':white_check_mark:' },
      { value: 'build', name: 'build:    빌드 시스템', emoji: ':package:' },
      { value: 'ci', name: 'ci:       CI 설정', emoji: ':ferris_wheel:' },
      { value: 'chore', name: 'chore:    기타 변경', emoji: ':hammer:' },
      { value: 'revert', name: 'revert:   되돌리기', emoji: ':rewind:' },
    ],
  },
};
