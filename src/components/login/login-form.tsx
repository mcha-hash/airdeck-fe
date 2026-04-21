"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useLogin } from "@/services/auth";

export function LoginForm() {
  const router = useRouter();
  const { mutate: doLogin, isPending, error } = useLogin();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    doLogin(
      { loginId, password },
      {
        onSuccess: () => {
          router.replace("/dashboard");
        },
      }
    );
  }

  // 에러 메시지 추출 (BE 응답의 중첩 error 래퍼는 client.ts 에서 이미 파싱됨)
  const errorMessage =
    error instanceof Error
      ? error.message
      : error
        ? "로그인에 실패했습니다."
        : null;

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
        </div>

        {errorMessage && (
          <p className="text-sm text-destructive" role="alert">
            {errorMessage}
          </p>
        )}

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
