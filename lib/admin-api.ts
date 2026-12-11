import "server-only";

import { NextResponse } from "next/server";

import {
  hasDashboardSession,
  isSameOriginRequest,
} from "@/lib/dashboard-session";
import {
  formatPrice,
  GiftServiceError,
  type GiftInput,
} from "@/lib/gifts";

// Utilitários das rotas /api/painel/*. Toda rota administrativa chama
// guardAdminRequest antes de qualquer coisa.

export function apiResponse(
  success: boolean,
  message: string,
  status = 200,
  extra: Record<string, unknown> = {},
) {
  return NextResponse.json({ success, message, ...extra }, { status });
}

export async function guardAdminRequest(request: Request) {
  if (!isSameOriginRequest(request)) {
    return apiResponse(false, "Origem não permitida.", 403);
  }

  if (!(await hasDashboardSession())) {
    return apiResponse(
      false,
      "Sua sessão expirou. Entre novamente.",
      401,
      { sessionExpired: true },
    );
  }

  return null;
}

export function adminErrorResponse(error: unknown, context: string) {
  console.error(`Erro no painel (${context}):`, error);

  if (error instanceof GiftServiceError && error.kind === "rejected") {
    // Mensagens do Apps Script são textos curtos e seguros para os noivos.
    return apiResponse(false, error.message, 400);
  }

  return apiResponse(
    false,
    "Não foi possível falar com a planilha agora. Tente novamente.",
    502,
  );
}

export async function readJson(request: Request) {
  try {
    const body = await request.json();
    return body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export const ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

const LIMITS = {
  name: 120,
  description: 600,
  price: 40,
  category: 60,
  url: 2000,
};

function field(value: unknown) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim()
    : "";
}

function isHttpUrl(value: string) {
  if (!value || value.length > LIMITS.url || /[\s<>"'\\]/.test(value)) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseGiftInput(
  body: Record<string, unknown> | null,
): { input: GiftInput | null; message: string } {
  if (!body) {
    return { input: null, message: "Requisição inválida." };
  }

  const name = field(body.name);
  const description = field(body.description);
  const price = field(body.price);
  const imageUrl = field(body.imageUrl);
  const storeUrl = field(body.storeUrl);
  const category = field(body.category);

  if (!name) {
    return { input: null, message: "Informe o nome do presente." };
  }

  if (name.length > LIMITS.name) {
    return {
      input: null,
      message: `O nome pode ter até ${LIMITS.name} caracteres.`,
    };
  }

  if (description.length > LIMITS.description) {
    return {
      input: null,
      message: `A descrição pode ter até ${LIMITS.description} caracteres.`,
    };
  }

  if (
    price &&
    (price.length > LIMITS.price || !formatPrice(price).startsWith("R$"))
  ) {
    return {
      input: null,
      message: "Preço inválido. Use, por exemplo, 250 ou 1.250,90.",
    };
  }

  if (!isHttpUrl(imageUrl)) {
    return {
      input: null,
      message: "Informe um endereço de imagem válido (começando com https://).",
    };
  }

  if (storeUrl && !isHttpUrl(storeUrl)) {
    return {
      input: null,
      message: "O link da loja precisa começar com https://.",
    };
  }

  if (category.length > LIMITS.category) {
    return {
      input: null,
      message: `A categoria pode ter até ${LIMITS.category} caracteres.`,
    };
  }

  return {
    input: { name, description, price, imageUrl, storeUrl, category },
    message: "",
  };
}
