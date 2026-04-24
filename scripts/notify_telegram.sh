#!/bin/bash

# 디버그 로그 (맨 먼저 실행)
exec 2>>/tmp/notify_debug.log
echo "=== $(date) ===" >&2
set -x

# 토큰은 scripts/.telegram-secrets 에서 로드 (.gitignore 처리됨).
# 없으면 환경변수 TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID 를 사용.
# 템플릿은 scripts/.telegram-secrets.example 참조.
SECRETS_FILE="$(dirname "$0")/.telegram-secrets"
if [[ -f "$SECRETS_FILE" ]]; then
  # shellcheck disable=SC1090
  source "$SECRETS_FILE"
fi
TOKEN="${TELEGRAM_BOT_TOKEN:-}"
CHAT_ID="${TELEGRAM_CHAT_ID:-}"

if [[ -z "$TOKEN" || -z "$CHAT_ID" ]]; then
  echo "TELEGRAM_BOT_TOKEN/CHAT_ID 미설정. 알림 스킵." >&2
  exit 0
fi

# Hook이 stdin으로 JSON을 넘겨줌
INPUT=$(cat)
echo "INPUT: $INPUT" >&2
TRANSCRIPT_PATH=$(echo "$INPUT" | jq -r '.transcript_path')
CWD=$(echo "$INPUT" | jq -r '.cwd // ""')
PROJECT=$(basename "$CWD")

# Windows 경로가 넘어오면 Git Bash용 POSIX 경로로 변환
# 예: C:\Users\...\transcript.jsonl -> /c/Users/.../transcript.jsonl
if [[ "$TRANSCRIPT_PATH" =~ ^[A-Za-z]: ]]; then
  TRANSCRIPT_PATH=$(echo "$TRANSCRIPT_PATH" | sed -e 's|\\|/|g' -e 's|^\([A-Za-z]\):|/\L\1|')
fi

# 파일이 없으면 기본 메시지로 폴백
if [[ ! -f "$TRANSCRIPT_PATH" ]]; then
  MSG="✅ Claude Code 작업 완료 ($(date '+%H:%M:%S'))
(transcript 읽기 실패: $TRANSCRIPT_PATH)"
  curl -s -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${CHAT_ID}" \
    --data-urlencode "text=${MSG}" > /dev/null
  exit 0
fi

# 마지막 assistant 텍스트 응답 추출 (최대 800자)
LAST_TEXT=$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="text") | .text' "$TRANSCRIPT_PATH" 2>/dev/null | tail -c 800)

# 토큰 사용량 누적 (세션 전체 기준)
TOKENS=$(jq -s '
  map(select(.type=="assistant") | .message.usage) |
  {
    input: (map(.input_tokens // 0) | add),
    output: (map(.output_tokens // 0) | add),
    cache_read: (map(.cache_read_input_tokens // 0) | add)
  }
' "$TRANSCRIPT_PATH" 2>/dev/null)

IN_TOK=$(echo "$TOKENS" | jq -r '.input')
OUT_TOK=$(echo "$TOKENS" | jq -r '.output')
CACHE_TOK=$(echo "$TOKENS" | jq -r '.cache_read')

# 마지막 user 입력 → 마지막 assistant 응답 소요 시간
LAST_USER_TS=$(jq -r 'select(.type=="user") | .timestamp // empty' "$TRANSCRIPT_PATH" 2>/dev/null | tail -n 1)
LAST_ASSISTANT_TS=$(jq -r 'select(.type=="assistant") | .timestamp // empty' "$TRANSCRIPT_PATH" 2>/dev/null | tail -n 1)

DURATION="N/A"
if [[ -n "$LAST_USER_TS" && -n "$LAST_ASSISTANT_TS" ]]; then
  # ISO 8601 -> Unix timestamp (Git Bash의 GNU date 사용)
  T1=$(date -d "$LAST_USER_TS" +%s 2>/dev/null)
  T2=$(date -d "$LAST_ASSISTANT_TS" +%s 2>/dev/null)
  if [[ -n "$T1" && -n "$T2" && "$T2" -ge "$T1" ]]; then
    SECS=$((T2 - T1))
    if [[ $SECS -lt 60 ]]; then
      DURATION="${SECS}초"
    else
      DURATION="$((SECS / 60))분 $((SECS % 60))초"
    fi
  fi
fi

# 메시지 조립
MSG="✅ 작업 완료"
[[ -n "$PROJECT" ]] && MSG="${MSG} · ${PROJECT}"
MSG="${MSG}
⏱ ${DURATION}
🔢 in ${IN_TOK} / out ${OUT_TOK} (cache ${CACHE_TOK})

${LAST_TEXT}"

# JSON body를 임시 파일로 작성 (UTF-8 유지)
TMPFILE=$(mktemp)
jq -n --arg cid "$CHAT_ID" --arg txt "$MSG" \
  '{chat_id: $cid, text: $txt}' > "$TMPFILE"

# 텔레그램 전송 (JSON body)
RESPONSE=$(curl -s -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" \
  -H "Content-Type: application/json; charset=utf-8" \
  --data-binary "@$TMPFILE")
echo "CURL RESPONSE: $RESPONSE" >&2
rm "$TMPFILE"
