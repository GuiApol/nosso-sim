import "server-only";

// ============================================================
// Comunicação segura entre o Next.js e o Google Apps Script
// para a lista de presentes.
//
// - Só roda no servidor ("server-only").
// - O token administrativo (RSVP_DASHBOARD_TOKEN) vai no CORPO
//   do POST e nunca é devolvido ao navegador.
// - O catálogo público expõe apenas os dados do presente; nomes
//   de convidados nunca saem daqui para a página pública.
// ============================================================

const REQUEST_TIMEOUT_MS = 15_000;

export const GIFT_STATUS = {
  available: "Disponível",
  reserved: "Reservado",
  purchased: "Comprado",
  canceled: "Cancelado",
  removed: "Removido",
} as const;

export type PublicGiftState = "available" | "reserved" | "purchased";

export type PublicGift = {
  id: string;
  name: string;
  description: string;
  priceLabel: string;
  imageUrl: string;
  storeUrl: string;
  category: string;
  state: PublicGiftState;
};

export type AdminGift = {
  id: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  storeUrl: string;
  category: string;
  status: string;
  createdAt: string;
};

export type GiftReservation = {
  id: string;
  giftId: string;
  giftName: string;
  guestName: string;
  date: string;
  status: string;
};

export class GiftServiceError extends Error {
  constructor(
    message: string,
    readonly kind: "config" | "network" | "rejected" = "network",
  ) {
    super(message);
    this.name = "GiftServiceError";
  }
}

type ScriptResult = {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
};

function getScriptUrl() {
  const scriptUrl = process.env.GOOGLE_SCRIPT_RSVP_URL;

  if (!scriptUrl) {
    throw new GiftServiceError(
      "A variável GOOGLE_SCRIPT_RSVP_URL não foi configurada.",
      "config",
    );
  }

  return scriptUrl;
}

function getAdminToken() {
  const token = process.env.RSVP_DASHBOARD_TOKEN;

  if (!token) {
    throw new GiftServiceError(
      "A variável RSVP_DASHBOARD_TOKEN não foi configurada.",
      "config",
    );
  }

  return token;
}

async function callScript(
  url: string | URL,
  init: RequestInit,
): Promise<ScriptResult> {
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Falha ao contatar o Apps Script:", error);
    throw new GiftServiceError(
      "Não foi possível se comunicar com a lista de presentes.",
    );
  }

  if (!response.ok) {
    throw new GiftServiceError(
      `O Apps Script respondeu com status ${response.status}.`,
    );
  }

  try {
    return (await response.json()) as ScriptResult;
  } catch {
    // O Apps Script devolve uma página HTML quando há erro de
    // implantação ou permissão.
    throw new GiftServiceError(
      "O Apps Script devolveu uma resposta inválida.",
    );
  }
}

function postToScript(body: Record<string, unknown>) {
  return callScript(getScriptUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(body),
  });
}

async function adminAction(body: Record<string, unknown>) {
  const result = await postToScript({
    ...body,
    token: getAdminToken(),
  });

  if (!result.success) {
    throw new GiftServiceError(
      result.message ?? "O Apps Script recusou a operação.",
      "rejected",
    );
  }

  return result;
}

// ==============================
// NORMALIZAÇÃO
// ==============================

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function isHttpUrl(value: string) {
  return /^https?:\/\/[^\s<>"'\\]+$/i.test(value);
}

function toAdminGift(raw: unknown): AdminGift | null {
  if (!raw || typeof raw !== "object") return null;

  const item = raw as Record<string, unknown>;
  const id = text(item.id).trim();

  if (!id) return null;

  return {
    id,
    name: text(item.name),
    description: text(item.description),
    price: text(item.price),
    imageUrl: text(item.imageUrl),
    storeUrl: text(item.storeUrl),
    category: text(item.category),
    status: text(item.status) || GIFT_STATUS.available,
    createdAt: text(item.createdAt),
  };
}

function toReservation(raw: unknown): GiftReservation | null {
  if (!raw || typeof raw !== "object") return null;

  const item = raw as Record<string, unknown>;
  const id = text(item.id).trim();

  if (!id) return null;

  return {
    id,
    giftId: text(item.giftId),
    giftName: text(item.giftName),
    guestName: text(item.guestName),
    date: text(item.date),
    status: text(item.status),
  };
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

// Aceita "250", "250,90", "1.250,90", "R$ 1.250,90" ou "250.90".
// Qualquer outro texto é exibido como foi digitado.
export function formatPrice(raw: string) {
  const value = raw.replace(/^R\$\s*/i, "").trim();

  if (!value) return "";

  let normalized: string | null = null;

  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) {
    normalized = value.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+(,\d{1,2})?$/.test(value)) {
    normalized = value.replace(",", ".");
  } else if (/^\d+\.\d{1,2}$/.test(value)) {
    normalized = value;
  }

  const amount = normalized === null ? NaN : Number(normalized);

  return Number.isFinite(amount) ? currency.format(amount) : raw.trim();
}

function toPublicState(status: string): PublicGiftState {
  if (status === GIFT_STATUS.purchased) return "purchased";
  if (status === GIFT_STATUS.available) return "available";

  return "reserved";
}

function toPublicGift(gift: AdminGift): PublicGift {
  return {
    id: gift.id,
    name: gift.name,
    description: gift.description,
    priceLabel: formatPrice(gift.price),
    imageUrl: isHttpUrl(gift.imageUrl) ? gift.imageUrl : "",
    storeUrl: isHttpUrl(gift.storeUrl) ? gift.storeUrl : "",
    category: gift.category.trim(),
    state: toPublicState(gift.status),
  };
}

// ==============================
// CONSULTA PÚBLICA
// ==============================

export async function getPublicGifts(): Promise<PublicGift[]> {
  const url = new URL(getScriptUrl());
  url.searchParams.set("action", "publicGifts");

  const result = await callScript(url, { method: "GET" });

  if (!result.success || !Array.isArray(result.gifts)) {
    throw new GiftServiceError(
      result.message ?? "Não foi possível carregar a lista de presentes.",
      "rejected",
    );
  }

  return result.gifts
    .map(toAdminGift)
    .filter(
      (gift): gift is AdminGift =>
        gift !== null && gift.status !== GIFT_STATUS.removed,
    )
    .map(toPublicGift);
}

// ==============================
// RESERVA PÚBLICA
// ==============================

// Tipo único (sem união) porque o projeto compila com "strict": false,
// e nesse modo o TypeScript não estreita uniões por "ok".
export type ReserveResult = {
  ok: boolean;
  unavailable: boolean;
  message: string;
};

export async function reserveGift(
  giftId: string,
  guestName: string,
): Promise<ReserveResult> {
  const result = await postToScript({
    action: "reserveGift",
    giftId,
    guestName,
  });

  if (result.success) {
    return { ok: true, unavailable: false, message: "" };
  }

  const message = text(result.message);
  const unavailable = /não está mais disponível/i.test(message);

  return {
    ok: false,
    unavailable,
    message: unavailable
      ? "Este presente acabou de ser reservado por outra pessoa."
      : "Não foi possível concluir a reserva. Tente novamente.",
  };
}

// ==============================
// OPERAÇÕES ADMINISTRATIVAS
// (chamar somente depois de validar a sessão do painel)
// ==============================

export async function getAdminGiftData() {
  const result = await adminAction({ action: "adminData" });

  const gifts = Array.isArray(result.gifts)
    ? result.gifts
        .map(toAdminGift)
        .filter((gift): gift is AdminGift => gift !== null)
    : [];

  const reservations = Array.isArray(result.reservations)
    ? result.reservations
        .map(toReservation)
        .filter(
          (reservation): reservation is GiftReservation =>
            reservation !== null,
        )
    : [];

  return { gifts, reservations };
}

export type GiftInput = {
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  storeUrl: string;
  category: string;
};

export async function createGift(input: GiftInput) {
  const result = await adminAction({ action: "createGift", ...input });
  return text(result.id);
}

export async function updateGift(id: string, input: GiftInput) {
  await adminAction({ action: "updateGift", id, ...input });
}

export async function deleteGift(id: string) {
  await adminAction({ action: "deleteGift", id });
}

export async function updateReservationStatus(
  id: string,
  status:
    | typeof GIFT_STATUS.reserved
    | typeof GIFT_STATUS.purchased
    | typeof GIFT_STATUS.canceled,
) {
  await adminAction({ action: "updateReservationStatus", id, status });
}
