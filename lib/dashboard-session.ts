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
// "next" faz o login retornar para a página pedida (só caminhos do painel).
export async function requireDashboardSession(next?: string) {
  if (!(await hasDashboardSession())) {
    redirect(
      next && isSafePanelPath(next)
        ? `/painel/login?next=${encodeURIComponent(next)}`
        : "/painel/login",
    );
  }
}

export function isSafePanelPath(path: string) {
  return /^\/painel(\/[\w-]*)*(\?[^#]*)?$/.test(path) && !path.startsWith("//");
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
