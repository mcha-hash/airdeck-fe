"use client";

import { useState } from "react";
import { useRouter } from "@/lib/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useLogin } from "@/services/auth";
import { ApiError } from "@/lib/api/types";
import { useLanguage } from "@/components/layout/language-provider";

export function LoginForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const { mutate: doLogin, isPending } = useLogin();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  /** HTTP 상태/네트워크 오류를 사용자 친화적 메시지로 매핑 */
  function getLoginErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      switch (error.status) {
        case 400:
        case 422:
          return t({
            ko: "아이디와 비밀번호를 확인해주세요.",
            en: "Please check your ID and password.",
          });
        case 401:
          return t({
            ko: "아이디 또는 비밀번호가 올바르지 않습니다.",
            en: "Incorrect ID or password.",
          });
        case 403:
          return t({
            ko: "계정이 비활성 상태입니다. 관리자에게 문의해주세요.",
            en: "Account is inactive. Please contact your administrator.",
          });
        case 404:
          return t({
            ko: "존재하지 않는 계정입니다.",
            en: "Account does not exist.",
          });
        case 423:
          return t({
            ko: "계정이 잠겼습니다. 관리자에게 문의해주세요.",
            en: "Account is locked. Please contact your administrator.",
          });
        case 429:
          return t({
            ko: "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.",
            en: "Too many login attempts. Please try again later.",
          });
        default:
          if (error.status >= 500) {
            return t({
              ko: "서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.",
              en: "A temporary server error occurred. Please try again later.",
            });
          }
          return t({
            ko: "로그인에 실패했습니다. 다시 시도해주세요.",
            en: "Login failed. Please try again.",
          });
      }
    }
    if (error instanceof TypeError) {
      // fetch 네트워크 실패 (CORS / DNS / offline 등)
      return t({
        ko: "네트워크 연결을 확인해주세요.",
        en: "Please check your network connection.",
      });
    }
    return t({
      ko: "로그인에 실패했습니다. 다시 시도해주세요.",
      en: "Login failed. Please try again.",
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    doLogin(
      { loginId, password },
      {
        onSuccess: () => {
          router.replace("/dashboard");
        },
        onError: (err) => {
          setErrorMessage(getLoginErrorMessage(err));
        },
      },
    );
  }

  return (
    <Card className="p-6 sm:p-8 bg-background/10 backdrop-blur-xl border-white/15 shadow-2xl">
      <form
        data-testid="login-form"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <div className="space-y-2">
          <Label htmlFor="loginId" className="text-white/80">
            {t({ ko: "사용자 ID", en: "User ID" })}
          </Label>
          <Input
            id="loginId"
            data-testid="login-loginId"
            type="text"
            placeholder={t({ ko: "아이디", en: "ID" })}
            autoComplete="username"
            autoFocus
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
            required
            disabled={isPending}
            aria-invalid={!!errorMessage}
            aria-describedby={errorMessage ? "login-error" : undefined}
            className="bg-white/5 border-white/20 text-white placeholder:text-white/40"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-white/80">
            {t({ ko: "비밀번호", en: "Password" })}
          </Label>
          <Input
            id="password"
            data-testid="login-password"
            type="password"
            placeholder={t({ ko: "비밀번호", en: "Password" })}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isPending}
            aria-invalid={!!errorMessage}
            aria-describedby={errorMessage ? "login-error" : undefined}
            className="bg-white/5 border-white/20 text-white placeholder:text-white/40"
          />
        </div>

        {errorMessage && (
          <p
            id="login-error"
            data-testid="login-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <Button
          data-testid="login-submit"
          type="submit"
          className="w-full hover:bg-primary hover:brightness-115 active:brightness-100"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t({ ko: "로그인 중...", en: "Logging in..." })}
            </>
          ) : (
            t({ ko: "로그인", en: "Login" })
          )}
        </Button>
      </form>
    </Card>
  );
}
