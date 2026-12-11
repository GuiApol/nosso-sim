// Chamadas do navegador para as rotas /api/painel/*.
// O token do Apps Script nunca passa por aqui: só o cookie de sessão.

export type AdminResult = {
  success: boolean;
  message: string;
  data: Record<string, unknown>;
};

export async function adminRequest(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<AdminResult> {
  let response: Response;

  try {
    response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    return {
      success: false,
      message: "Sem conexão. Verifique a internet e tente novamente.",
      data: {},
    };
  }

  let result: {
    success?: boolean;
    message?: string;
    sessionExpired?: boolean;
    [key: string]: unknown;
  };

  try {
    result = await response.json();
  } catch {
    result = {};
  }

  if (result.sessionExpired) {
    window.location.href = "/painel/login";
  }

  return {
    success: response.ok && Boolean(result.success),
    message:
      result.message ??
      (response.ok ? "Feito." : "Não foi possível concluir a operação."),
    data: result,
  };
}

export function formatDateTime(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Fortaleza",
  }).format(date);
}
