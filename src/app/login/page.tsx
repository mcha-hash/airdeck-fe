import { BringToFront } from "lucide-react";
import { LoginForm } from "@/components/login/login-form";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-linear-to-br from-[var(--login-bg-from)] via-[var(--login-bg-via)] to-[var(--login-bg-to)]">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <BringToFront className="w-6 h-6 text-primary-foreground" />
            </div>
            <h1 className="text-3xl font-black text-white">ACROSS AIRDECK</h1>
          </div>
          <p className="text-[var(--login-subtitle)] text-sm">K-Aviation Management System</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
