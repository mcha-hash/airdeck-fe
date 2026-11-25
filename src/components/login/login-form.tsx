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
          return t("login.login-form.pleaseCheckYourId");
        case 401:
          return t("login.login-form.incorrectIdOrPassword");
        case 403:
          return t("login.login-form.accountIsInactivePlease");
        case 404:
          return t("login.login-form.accountDoesNotExist");
        case 423:
          return t("login.login-form.accountIsLockedPlease");
        case 429:
          return t("login.login-form.tooManyLoginAttempts");
        default:
          if (error.status >= 500) {
            return t("login.login-form.aTemporaryServerError");
          }
          return t("login.login-form.loginFailedPleaseTry");
      }
    }
    if (error instanceof TypeError) {
      // fetch 네트워크 실패 (CORS / DNS / offline 등)
      return t("login.login-form.pleaseCheckYourNetwork");
    }
    return t("login.login-form.loginFailedPleaseTry");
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
            {t("login.login-form.userId")}
          </Label>
          <Input
            id="loginId"
            data-testid="login-loginId"
            type="text"
            placeholder={t("login.login-form.id")}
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
            {t("login.login-form.password")}
          </Label>
          <Input
            id="password"
            data-testid="login-password"
            type="password"
            placeholder={t("login.login-form.password")}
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
              {t("login.login-form.loggingIn")}
            </>
          ) : (
            t("login.login-form.login")
          )}
        </Button>
      </form>
    </Card>
  );
}
