import type { Metadata } from "next";

import { requireDashboardSession } from "@/lib/dashboard-session";
import {
  formatPrice,
  getAdminGiftData,
  GIFT_STATUS,
} from "@/lib/gifts";

import { simplifyTitle, toBrazilianPrice } from "@/lib/product-preview";

import { PanelError } from "../PanelError";
import { PanelShell } from "../PanelShell";
import type { GiftPrefill } from "./GiftFormDialog";
import { GiftManager, type ManagedGift } from "./GiftManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel · Presentes",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function param(params: Record<string, string | string[] | undefined>, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value ?? "").trim();
}

function httpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : "";
  } catch {
    return "";
  }
}

// Dados trazidos pelo botão "+ Lista Nosso Sim" (favorito do navegador).
function readPrefill(
  params: Record<string, string | string[] | undefined>,
): GiftPrefill | null {
  if (param(params, "novo") !== "1") return null;

  return {
    name: simplifyTitle(param(params, "n")).slice(0, 120),
    imageUrl: httpUrl(param(params, "f")).slice(0, 2000),
    price: toBrazilianPrice(param(params, "p")),
    storeUrl: httpUrl(param(params, "l")).slice(0, 2000),
  };
}

export default async function PainelPresentesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      typeof value === "string" ? [[key, value]] : [],
    ),
  ).toString();

  await requireDashboardSession(
    `/painel/presentes${query ? `?${query}` : ""}`,
  );

  const prefill = readPrefill(params);

  let gifts: ManagedGift[] | null = null;

  try {
    const data = await getAdminGiftData();

    gifts = data.gifts.map((gift) => {
      // Reserva ativa mais recente do presente (a lista já vem da mais
      // nova para a mais antiga).
      const active = data.reservations.find(
        (reservation) =>
          reservation.giftId === gift.id &&
          (reservation.status === GIFT_STATUS.reserved ||
            reservation.status === GIFT_STATUS.purchased),
      );

      return {
        ...gift,
        priceLabel: formatPrice(gift.price),
        reservedBy: active?.guestName ?? "",
      };
    });
  } catch (error) {
    console.error("Erro ao carregar presentes do painel:", error);
  }

  return (
    <PanelShell
      active="presentes"
      description="Cadastre e organize os presentes da lista."
    >
      {gifts === null ? (
        <PanelError />
      ) : (
        <GiftManager gifts={gifts} prefill={prefill} />
      )}
    </PanelShell>
  );
}
