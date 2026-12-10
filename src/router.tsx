// 라우트 정의. 기존 src/app/** 폴더 구조(레이아웃·loading·page)를 그대로 옮긴 것이다.
// 새 화면을 추가하면 page.tsx 를 만들고 여기에 한 줄 등록한다.
import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { createBrowserRouter, Navigate, Outlet } from "react-router";

import RootLayout from "./app/layout";
import LoginLayout from "./app/login/layout";
import MainLayout from "./app/(main)/layout";
import MainLoading from "./app/(main)/loading";
import DocumentationLayout from "./app/(main)/documentation/layout";
import DocumentationLoading from "./app/(main)/documentation/loading";
import ResourceLayout from "./app/(main)/resource/layout";
import ResourceLoading from "./app/(main)/resource/loading";
import SettingLayout from "./app/(main)/setting/layout";
import SettingLoading from "./app/(main)/setting/loading";

// 페이지는 라우트 단위로 코드분할한다.
function page(path: string, load: () => Promise<{ default: ComponentType }>) {
  const Page = lazy(load);
  return { path, element: <Page /> };
}

// 레이아웃(children) 안에 하위 라우트를 넣고, 하위 페이지 로딩 중에는 loading 을 보여준다.
function layout(
  Layout: ComponentType<{ children: ReactNode }>,
  Loading?: ComponentType,
) {
  return (
    <Layout>
      <Suspense fallback={Loading ? <Loading /> : null}>
        <Outlet />
      </Suspense>
    </Layout>
  );
}

export const router = createBrowserRouter([
  {
    element: layout(RootLayout),
    children: [
      { path: "/", element: <Navigate to="/dashboard" replace /> },
      {
        path: "/login",
        element: layout(LoginLayout),
        children: [page("", () => import("./app/login/page"))],
      },
      {
        element: layout(MainLayout, MainLoading),
        children: [
          page("dashboard", () => import("./app/(main)/dashboard/page")),
          page("schedule", () => import("./app/(main)/schedule/page")),
          page("charter-reservation", () => import("./app/(main)/charter-reservation/page")),
          page("fleet-schedule", () => import("./app/(main)/fleet-schedule/page")),
          page("crew-schedule", () => import("./app/(main)/crew-schedule/page")),
          page("notam", () => import("./app/(main)/notam/page")),
          page("wni-weather", () => import("./app/(main)/wni-weather/page")),
          page("event-logs", () => import("./app/(main)/event-logs/page")),
          page("transaction-logs", () => import("./app/(main)/transaction-logs/page")),
          page("dev/toast-test", () => import("./app/(main)/dev/toast-test/page")),
          {
            path: "documentation",
            element: layout(DocumentationLayout, DocumentationLoading),
            children: [
              page("airworthiness-certificate", () => import("./app/(main)/documentation/airworthiness-certificate/page")),
              page("briefing", () => import("./app/(main)/documentation/briefing/page")),
              page("daily-flight-log", () => import("./app/(main)/documentation/daily-flight-log/page")),
              page("flight-career-certificate", () => import("./app/(main)/documentation/flight-career-certificate/page")),
              page("flight-experience-certificate", () => import("./app/(main)/documentation/flight-experience-certificate/page")),
              page("flight-experience-retention", () => import("./app/(main)/documentation/flight-experience-retention/page")),
              page("logbook", () => import("./app/(main)/documentation/logbook/page")),
              page("management", () => import("./app/(main)/documentation/management/page")),
              page("noise-certificate", () => import("./app/(main)/documentation/noise-certificate/page")),
              page("off-airport-landing-permit", () => import("./app/(main)/documentation/off-airport-landing-permit/page")),
              page("operating-limitations", () => import("./app/(main)/documentation/operating-limitations/page")),
              page("operational-fpl", () => import("./app/(main)/documentation/operational-fpl/page")),
              page("passenger-manifest", () => import("./app/(main)/documentation/passenger-manifest/page")),
              page("radio-station-license", () => import("./app/(main)/documentation/radio-station-license/page")),
              page("registration-certificate", () => import("./app/(main)/documentation/registration-certificate/page")),
              page("takeoff-landing-permit", () => import("./app/(main)/documentation/takeoff-landing-permit/page")),
              page("wb", () => import("./app/(main)/documentation/wb/page")),
            ],
          },
          {
            path: "resource",
            element: layout(ResourceLayout, ResourceLoading),
            children: [
              page("clients", () => import("./app/(main)/resource/clients/page")),
              page("crew", () => import("./app/(main)/resource/crew/page")),
              page("fleet", () => import("./app/(main)/resource/fleet/page")),
              page("fuel-defaults", () => import("./app/(main)/resource/fuel-defaults/page")),
              page("heliport-clearances", () => import("./app/(main)/resource/heliport-clearances/page")),
              page("heliports", () => import("./app/(main)/resource/heliports/page")),
              page("military-permits", () => import("./app/(main)/resource/military-permits/page")),
              page("ops-clearances", () => import("./app/(main)/resource/ops-clearances/page")),
              page("passengers", () => import("./app/(main)/resource/passengers/page")),
              page("vip-types", () => import("./app/(main)/resource/vip-types/page")),
              page("waypoints", () => import("./app/(main)/resource/waypoints/page")),
            ],
          },
          {
            path: "setting",
            element: layout(SettingLayout, SettingLoading),
            children: [
              page("demo", () => import("./app/(main)/setting/demo/page")),
              page("roles", () => import("./app/(main)/setting/roles/page")),
              page("sessions", () => import("./app/(main)/setting/sessions/page")),
              page("system", () => import("./app/(main)/setting/system/page")),
              page("user-settings", () => import("./app/(main)/setting/user-settings/page")),
              page("users", () => import("./app/(main)/setting/users/page")),
            ],
          },
        ],
      },
    ],
  },
]);
