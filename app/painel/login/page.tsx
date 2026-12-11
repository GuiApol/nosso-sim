import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  DASHBOARD_COOKIE_NAME,
  verifyDashboardSession,
} from "@/lib/dashboard-auth";
import { isSafePanelPath } from "@/lib/dashboard-session";

import { LoginForm } from "./LoginForm";

export default async function DashboardLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next: rawNext } = await searchParams;
  const nextValue = Array.isArray(rawNext) ? rawNext[0] : rawNext;
  // Depois do login, volta para a página do painel que foi pedida.
  const next =
    nextValue && isSafePanelPath(nextValue) ? nextValue : "/painel";

  const cookieStore = await cookies();

  const session = cookieStore.get(
    DASHBOARD_COOKIE_NAME,
  )?.value;

  if (verifyDashboardSession(session)) {
    redirect(next);
  }

  return <LoginForm next={next} />;
}
