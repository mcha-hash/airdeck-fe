"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useLogin } from "@/services/auth";
import { ApiError } from "@/lib/api/types";

/** HTTP 상태/네트워크 오류를 사용자 친화적 메시지로 매핑 */
function getLoginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
      case 422:
        return "아이디와 비밀번호를 확인해주세요.";
      case 401:
        return "아이디 또는 비밀번호가 올바르지 않습니다.";
      case 403:
        return "계정이 비활성 상태입니다. 관리자에게 문의해주세요.";
      case 404:
        return "존재하지 않는 계정입니다.";
      case 423:
        return "계정이 잠겼습니다. 관리자에게 문의해주세요.";
      case 429:
        return "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.";
      default:
        if (error.status >= 500) {
          return "서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.";
        }
        return "로그인에 실패했습니다. 다시 시도해주세요.";
    }
  }
  if (error instanceof TypeError) {
    // fetch 네트워크 실패 (CORS / DNS / offline 등)
    return "네트워크 연결을 확인해주세요.";
  }
  return "로그인에 실패했습니다. 다시 시도해주세요.";
}

export function LoginForm() {
  const router = useRouter();
  const { mutate: doLogin, isPending } = useLogin();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
          const message = getLoginErrorMessage(err);
          setErrorMessage(message);
          toast.error(message);
        },
      }
    );
  }

  return (
    <Card className="p-8 bg-background/95 backdrop-blur border-border">
      <form
        data-testid="login-form"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <div className="space-y-2">
          <Label htmlFor="loginId">User ID</Label>
          <Input
            id="loginId"
            data-testid="login-loginId"
            type="text"
            placeholder="ID"
            autoComplete="username"
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
            required
            disabled={isPending}
            className="bg-background"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">User Password</Label>
          <Input
            id="password"
            data-testid="login-password"
            type="password"
            placeholder="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isPending}
            className="bg-background"
          />
          {errorMessage && (
            <p
              data-testid="login-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errorMessage}
            </p>
          )}
        </div>

        <Button
          data-testid="login-submit"
          type="submit"
          className="w-full"
          disabled={isPending}
        >
          {isPending ? "Logging in..." : "Login"}
        </Button>
      </form>
    </Card>
  );
}
