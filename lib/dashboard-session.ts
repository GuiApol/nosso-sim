import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  DASHBOARD_COOKIE_NAME,
  verifyDashboardSession,
} from "@/lib/dashboard-auth";

// Atalhos sobre o login existente (lib/dashboard-auth.ts), que continua
// sendo a única fonte de verdade da sessão do painel.

export async function hasDashboardSession() {
  const cookieStore = await cookies();

  return verifyDashboardSession(
    cookieStore.get(DASHBOARD_COOKIE_NAME)?.value,
  );
}

// Para páginas do painel: sem sessão válida, volta para o login.
export async function requireDashboardSession() {
  if (!(await hasDashboardSession())) {
    redirect("/painel/login");
  }
}

// Para rotas de API: aceita só chamadas vindas do próprio site.
export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) return true;

  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
