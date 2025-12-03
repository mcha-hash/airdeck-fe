"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export function LoginForm() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsLoading(true);

    // Simulate authentication
    setTimeout(() => {
      router.push("/dashboard");
    }, 1000);
  }

  return (
    <Card className="p-8 bg-background/95 backdrop-blur border-border">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="username">User ID</Label>
          <Input
            id="username"
            type="text"
            placeholder="ID"
            required
            className="bg-background"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">User Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="password"
            required
            className="bg-background"
          />
        </div>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Login"}
        </Button>
      </form>
    </Card>
  );
}
