import type { Metadata } from "next";

import { requireDashboardSession } from "@/lib/dashboard-session";
import {
  formatPrice,
  getAdminGiftData,
  GIFT_STATUS,
} from "@/lib/gifts";

import { PanelError } from "../PanelError";
import { PanelShell } from "../PanelShell";
import { GiftManager, type ManagedGift } from "./GiftManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel · Presentes",
  robots: { index: false, follow: false },
};

export default async function PainelPresentesPage() {
  await requireDashboardSession();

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
      {gifts === null ? <PanelError /> : <GiftManager gifts={gifts} />}
    </PanelShell>
  );
}
