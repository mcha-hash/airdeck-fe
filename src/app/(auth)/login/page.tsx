import { LoginForm } from "@/components/login/login-form";
import { PlaneTakeoff } from "lucide-react";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-[#0a1628] via-[#162447] to-[#1f4068]">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            {/* 
              Tailwind CSS의 className에 bg-[--color-primary]를 사용하면 
              globals.css에서 정의한 CSS 변수(--color-primary)를 배경색으로 적용 가능
              -> ex) 'bg-[--color-primary]' : globals.css의 :root 및 .dark에서 정의된 색상이 자동 적용됨
            */}
            <div className="w-10 h-10 bg-indigo-800 rounded-lg flex items-center justify-center">
              <PlaneTakeoff className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white">
              ACROSS PLANNER-HELI
            </h1>
          </div>
          <p className="text-blue-300 text-sm">K-Aviation Management System</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
