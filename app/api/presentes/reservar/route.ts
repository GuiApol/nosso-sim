import { NextResponse } from "next/server";

import { reserveGift } from "@/lib/gifts";

type ReserveRequest = {
  giftId?: unknown;
  guestName?: unknown;
  // Campo invisível: pessoas não preenchem, robôs costumam preencher.
  website?: unknown;
};

const GIFT_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

function json(
  success: boolean,
  message: string,
  status = 200,
  extra: Record<string, unknown> = {},
) {
  return NextResponse.json({ success, message, ...extra }, { status });
}

function normalizeGuestName(value: unknown) {
  if (typeof value !== "string") return "";

  return value
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // Um nome nunca começa com estes símbolos; removê-los impede
    // que o texto seja interpretado como fórmula na planilha.
    .replace(/^[=+\-@\s]+/, "")
    .slice(0, 80);
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) return true;

  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return json(false, "Origem não permitida.", 403);
  }

  let body: ReserveRequest;

  try {
    body = (await request.json()) as ReserveRequest;
  } catch {
    return json(false, "Requisição inválida.", 400);
  }

  if (typeof body.website === "string" && body.website.trim()) {
    // Resposta neutra para não ensinar o robô a contornar o filtro.
    return json(true, "Presente reservado com sucesso.");
  }

  const giftId = typeof body.giftId === "string" ? body.giftId.trim() : "";
  const guestName = normalizeGuestName(body.guestName);

  if (!GIFT_ID_PATTERN.test(giftId)) {
    return json(false, "Presente inválido.", 400);
  }

  if (guestName.length < 2 || !/[a-zà-ÿ]/i.test(guestName)) {
    return json(false, "Informe seu nome para reservar.", 400);
  }

  try {
    const result = await reserveGift(giftId, guestName);

    if (!result.ok) {
      return json(
        false,
        result.message,
        result.unavailable ? 409 : 502,
        { unavailable: result.unavailable },
      );
    }

    return json(true, "Presente reservado com sucesso.");
  } catch (error) {
    console.error("Erro ao reservar presente:", error);

    return json(
      false,
      "Não foi possível concluir a reserva agora. Tente novamente em instantes.",
      502,
    );
  }
}
