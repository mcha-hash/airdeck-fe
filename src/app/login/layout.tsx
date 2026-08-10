import { LoginFontScaleReset } from "@/components/login/login-font-scale-reset";

export default function LoginLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <LoginFontScaleReset />
      {children}
    </>
  );
}
