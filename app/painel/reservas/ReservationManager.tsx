"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import type { GiftReservation } from "@/lib/gifts";

import { adminRequest, formatDateTime } from "../admin-client";

type Filter = "active" | "Reservado" | "Comprado" | "Cancelado" | "all";

type Notice = { kind: "success" | "error"; text: string } | null;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "active", label: "Ativas" },
  { id: "Reservado", label: "Reservadas" },
  { id: "Comprado", label: "Compradas" },
  { id: "Cancelado", label: "Canceladas" },
  { id: "all", label: "Todas" },
];

const STATUS_STYLE: Record<string, string> = {
  Reservado: "bg-amber-100 text-amber-800",
  Comprado: "bg-[#6d1f32]/10 text-[#6d1f32]",
  Cancelado: "bg-black/5 text-[#777]",
};

type Action = {
  status: "Reservado" | "Comprado" | "Cancelado";
  label: string;
  tone: "primary" | "neutral" | "danger";
};

function actionsFor(status: string): Action[] {
  switch (status) {
    case "Reservado":
      return [
        { status: "Comprado", label: "Marcar como comprado", tone: "primary" },
        { status: "Cancelado", label: "Cancelar", tone: "danger" },
      ];
    case "Comprado":
      return [
        { status: "Reservado", label: "Voltar para reservado", tone: "neutral" },
        { status: "Cancelado", label: "Cancelar", tone: "danger" },
      ];
    case "Cancelado":
      return [{ status: "Reservado", label: "Reativar", tone: "neutral" }];
    default:
      return [];
  }
}

const TONE: Record<Action["tone"], string> = {
  primary: "bg-[#6d1f32] text-white hover:bg-[#581827]",
  neutral:
    "border border-black/10 text-[#444] hover:border-[#6d1f32]/40 hover:text-[#6d1f32]",
  danger: "border border-red-200 text-red-700 hover:bg-red-50",
};

export function ReservationManager({
  reservations,
  removedGiftIds,
}: {
  reservations: GiftReservation[];
  removedGiftIds: string[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("active");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<Notice>(null);

  const removed = useMemo(() => new Set(removedGiftIds), [removedGiftIds]);

  const count = (status: string) =>
    reservations.filter((item) => item.status === status).length;

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    return reservations.filter((item) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active"
          ? item.status === "Reservado" || item.status === "Comprado"
          : item.status === filter);

      const matchesSearch =
        !term ||
        item.guestName.toLowerCase().includes(term) ||
        item.giftName.toLowerCase().includes(term);

      return matchesFilter && matchesSearch;
    });
  }, [reservations, filter, search]);

  async function changeStatus(item: GiftReservation, action: Action) {
    if (
      action.status === "Cancelado" &&
      !window.confirm(
        `Cancelar a reserva de ${item.guestName} para "${item.giftName}"?\n\nO presente volta a ficar disponível para os convidados.`,
      )
    ) {
      return;
    }

    setBusy(`${item.id}:${action.status}`);
    setNotice(null);

    const result = await adminRequest(
      `/api/painel/reservas/${encodeURIComponent(item.id)}`,
      "PATCH",
      { status: action.status },
    );

    setBusy("");

    if (!result.success) {
      setNotice({ kind: "error", text: result.message });
      return;
    }

    const messages: Record<Action["status"], string> = {
      Comprado: `"${item.giftName}" marcado como comprado.`,
      Cancelado: `Reserva cancelada. "${item.giftName}" está disponível de novo.`,
      Reservado: `"${item.giftName}" voltou para reservado.`,
    };

    setNotice({ kind: "success", text: messages[action.status] });
    router.refresh();
  }

  return (
    <>
      <section className="mt-10 grid grid-cols-3 gap-3 sm:gap-5">
        <Stat label="Reservados" value={count("Reservado")} />
        <Stat label="Comprados" value={count("Comprado")} />
        <Stat label="Cancelados" value={count("Cancelado")} />
      </section>

      <section className="mt-10 overflow-hidden rounded-[2rem] border border-black/10 bg-white shadow-xl shadow-black/5">
        <div className="flex flex-col gap-5 border-b border-black/10 px-6 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-[var(--font-heading)] text-3xl text-[#1f1f1f]">
              Reservas
            </h2>
            <p className="mt-2 text-sm text-[#777]">
              {visible.length} de {reservations.length} reservas
            </p>
          </div>

          <label className="relative block">
            <span className="sr-only">Buscar reserva</span>
            <Search
              aria-hidden="true"
              className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#888]"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar convidado ou presente"
              className="min-h-12 w-full rounded-full border border-black/10 bg-[#f8f6f2] pl-12 pr-5 text-sm outline-none transition focus:border-[#6d1f32] sm:w-72"
            />
          </label>
        </div>

        <div
          role="group"
          aria-label="Filtrar reservas"
          className="flex gap-2 overflow-x-auto border-b border-black/10 px-6 py-4 sm:px-8"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter === item.id
                  ? "bg-[#1f1f1f] text-white"
                  : "bg-[#f8f6f2] text-[#555] hover:text-[#6d1f32]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            className={`mx-6 mt-6 rounded-2xl px-5 py-4 text-sm leading-6 sm:mx-8 ${
              notice.kind === "error"
                ? "border border-red-200 bg-red-50 text-red-700"
                : "border border-[#7c8465]/30 bg-[#7c8465]/10 text-[#3f4533]"
            }`}
          >
            {notice.text}
          </div>
        )}

        {visible.length === 0 ? (
          <div className="px-6 py-16 text-center text-[#777]">
            {reservations.length === 0
              ? "Nenhuma reserva ainda. Elas aparecem aqui assim que um convidado reservar um presente."
              : "Nenhuma reserva encontrada com esse filtro."}
          </div>
        ) : (
          <ul className="divide-y divide-black/10">
            {visible.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-4 px-6 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        STATUS_STYLE[item.status] ?? "bg-black/5 text-[#555]"
                      }`}
                    >
                      {item.status || "—"}
                    </span>
                    <span className="text-sm text-[#888]">
                      {formatDateTime(item.date)}
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-semibold text-[#262626]">
                    {item.guestName}
                  </p>
                  <p className="text-sm text-[#666]">
                    {item.giftName}
                    {removed.has(item.giftId) && (
                      <span className="ml-2 text-xs text-[#999]">
                        (removido da lista)
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {actionsFor(item.status).map((action) => {
                    const key = `${item.id}:${action.status}`;
                    const loading = busy === key;

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => changeStatus(item, action)}
                        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition disabled:opacity-50 ${TONE[action.tone]}`}
                      >
                        {loading && (
                          <LoaderCircle
                            aria-hidden="true"
                            className="h-4 w-4 animate-spin"
                          />
                        )}
                        {action.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-[1.5rem] border border-black/10 bg-white p-4 shadow-lg shadow-black/5 sm:rounded-[1.75rem] sm:p-6">
      <p className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[#7c8465] sm:text-xs sm:tracking-[0.24em]">
        {label}
      </p>
      <p className="mt-2 font-[var(--font-heading)] text-4xl text-[#1f1f1f] sm:text-5xl">
        {value}
      </p>
    </article>
  );
}
