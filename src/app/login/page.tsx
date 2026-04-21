"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BringToFront } from "lucide-react";
import { LoginForm } from "@/components/login/login-form";
import { getAccessToken } from "@/lib/auth/token-storage";

export default function LoginPage() {
  const router = useRouter();

  // 이미 인증된 경우 대시보드로 이동
  useEffect(() => {
    if (getAccessToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-[#0a1628] via-[#162447] to-[#1f4068]">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-ring rounded-lg flex items-center justify-center">
              <BringToFront className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl font-black text-white">ACROSS AIRDECK</h1>
          </div>
          <p className="text-blue-300 text-sm">K-Aviation Management System</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
