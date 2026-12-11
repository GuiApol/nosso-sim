import type { Metadata } from "next";

import { requireDashboardSession } from "@/lib/dashboard-session";
import { getAdminGiftData, type GiftReservation } from "@/lib/gifts";

import { PanelError } from "../PanelError";
import { PanelShell } from "../PanelShell";
import { ReservationManager } from "./ReservationManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel · Reservas",
  robots: { index: false, follow: false },
};

export default async function PainelReservasPage() {
  await requireDashboardSession();

  let reservations: GiftReservation[] | null = null;
  let removedGiftIds: string[] = [];

  try {
    const data = await getAdminGiftData();
    reservations = data.reservations;
    removedGiftIds = data.gifts
      .filter((gift) => gift.status === "Removido")
      .map((gift) => gift.id);
  } catch (error) {
    console.error("Erro ao carregar reservas do painel:", error);
  }

  return (
    <PanelShell
      active="reservas"
      description="Acompanhe quem reservou cada presente."
    >
      {reservations === null ? (
        <PanelError />
      ) : (
        <ReservationManager
          reservations={reservations}
          removedGiftIds={removedGiftIds}
        />
      )}
    </PanelShell>
  );
}
