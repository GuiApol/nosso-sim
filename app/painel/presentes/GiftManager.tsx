"use client";

import {
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminGift } from "@/lib/gifts";

import { adminRequest } from "../admin-client";
import { GiftFormDialog, type GiftPrefill } from "./GiftFormDialog";
import { StoreButton } from "./StoreButton";
import { Thumb } from "./Thumb";

export type ManagedGift = AdminGift & {
  priceLabel: string;
  reservedBy: string;
};

type Notice = { kind: "success" | "error"; text: string } | null;

const PRESET_CATEGORIES = [
  "Cozinha",
  "Mesa posta",
  "Casa",
  "Quarto",
  "Banheiro",
  "Decoração",
  "Eletrodomésticos",
  "Eletrônicos",
  "Experiências",
  "Outros",
];

const STATUS_STYLE: Record<string, string> = {
  Disponível: "bg-[#7c8465]/15 text-[#4f5640]",
  Reservado: "bg-amber-100 text-amber-800",
  Comprado: "bg-[#6d1f32]/10 text-[#6d1f32]",
  Removido: "bg-black/5 text-[#777]",
};

export function GiftManager({
  gifts,
  prefill,
}: {
  gifts: ManagedGift[];
  prefill: GiftPrefill | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showRemoved, setShowRemoved] = useState(false);
  // Veio do botão "+ Lista Nosso Sim": já abre o cadastro preenchido.
  const [editing, setEditing] = useState<ManagedGift | "new" | null>(
    prefill ? "new" : null,
  );
  const [activePrefill, setActivePrefill] = useState(prefill);
  const [removingId, setRemovingId] = useState("");
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    // Limpa o endereço para o cadastro não reabrir ao atualizar a página.
    if (prefill) {
      window.history.replaceState(null, "", "/painel/presentes");
    }
  }, [prefill]);

  function closeDialog() {
    setEditing(null);
    setActivePrefill(null);
  }

  const active = gifts.filter((gift) => gift.status !== "Removido");
  const removed = gifts.filter((gift) => gift.status === "Removido");

  const categories = useMemo(() => {
    const all = new Set(PRESET_CATEGORIES);
    gifts.forEach((gift) => gift.category && all.add(gift.category));
    return Array.from(all).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [gifts]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const source = showRemoved ? removed : active;

    if (!term) return source;

    return source.filter(
      (gift) =>
        gift.name.toLowerCase().includes(term) ||
        gift.category.toLowerCase().includes(term) ||
        gift.reservedBy.toLowerCase().includes(term),
    );
  }, [search, showRemoved, active, removed]);

  const count = (status: string) =>
    active.filter((gift) => gift.status === status).length;

  async function removeGift(gift: ManagedGift) {
    const warning = gift.reservedBy
      ? `\n\n"${gift.name}" tem uma reserva ativa de ${gift.reservedBy}. A reserva continua no histórico.`
      : "";

    if (
      !window.confirm(
        `Remover "${gift.name}" da lista pública?${warning}\n\nA linha continua na planilha com o status "Removido".`,
      )
    ) {
      return;
    }

    setRemovingId(gift.id);
    setNotice(null);

    const result = await adminRequest(
      `/api/painel/presentes/${encodeURIComponent(gift.id)}`,
      "DELETE",
    );

    setRemovingId("");
    setNotice({
      kind: result.success ? "success" : "error",
      text: result.success ? `"${gift.name}" foi removido da lista.` : result.message,
    });

    if (result.success) router.refresh();
  }

  function handleSaved(message: string) {
    closeDialog();
    setNotice({ kind: "success", text: message });
    router.refresh();
  }

  return (
    <>
      <section className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <Stat label="Na lista" value={active.length} />
        <Stat label="Disponíveis" value={count("Disponível")} />
        <Stat label="Reservados" value={count("Reservado")} />
        <Stat label="Comprados" value={count("Comprado")} />
      </section>

      <section className="mt-10 rounded-[2rem] border border-black/10 bg-white shadow-xl shadow-black/5">
        <div className="flex flex-col gap-5 border-b border-black/10 px-6 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-[var(--font-heading)] text-3xl text-[#1f1f1f]">
              {showRemoved ? "Presentes removidos" : "Presentes"}
            </h2>
            <p className="mt-2 text-sm text-[#777]">
              {showRemoved
                ? "Ficam guardados para preservar o histórico das reservas."
                : "Os presentes abaixo aparecem para os convidados em /presentes."}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <label className="relative block">
              <span className="sr-only">Buscar presente</span>
              <Search
                aria-hidden="true"
                className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#888]"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar presente"
                className="min-h-12 w-full rounded-full border border-black/10 bg-[#f8f6f2] pl-12 pr-5 text-sm outline-none transition focus:border-[#6d1f32] sm:w-56"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowRemoved((value) => !value)}
              className="min-h-12 rounded-full border border-black/10 px-5 text-sm font-semibold text-[#555] transition hover:border-[#6d1f32]/40 hover:text-[#6d1f32]"
            >
              {showRemoved
                ? "Voltar aos presentes"
                : `Ver removidos (${removed.length})`}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setEditing("new");
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#6d1f32] px-6 text-sm font-semibold text-white transition hover:bg-[#581827]"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Novo presente
            </button>
          </div>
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
            {search
              ? "Nenhum presente encontrado."
              : showRemoved
                ? "Nenhum presente removido."
                : "Nenhum presente cadastrado ainda. Clique em “Novo presente” para começar."}
          </div>
        ) : (
          <ul className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8 xl:grid-cols-3">
            {visible.map((gift) => (
              <li key={gift.id}>
                <AdminGiftCard
                  gift={gift}
                  busy={removingId === gift.id}
                  onEdit={() => {
                    setNotice(null);
                    setEditing(gift);
                  }}
                  onRemove={() => removeGift(gift)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <StoreButton />

      {editing && (
        <GiftFormDialog
          gift={editing === "new" ? null : editing}
          prefill={editing === "new" ? activePrefill : null}
          categories={categories}
          onClose={closeDialog}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-[1.5rem] border border-black/10 bg-white p-4 shadow-lg shadow-black/5 sm:rounded-[1.75rem] sm:p-6">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[#7c8465] sm:text-xs sm:tracking-[0.24em]">
        {label}
      </p>
      <p className="mt-2 font-[var(--font-heading)] text-4xl text-[#1f1f1f] sm:text-5xl">
        {value}
      </p>
    </article>
  );
}

function AdminGiftCard({
  gift,
  busy,
  onEdit,
  onRemove,
}: {
  gift: ManagedGift;
  busy: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const removed = gift.status === "Removido";

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-black/10 bg-[#fdfcfa]">
      <div className="relative h-44 bg-[#f3efe8]">
        <Thumb src={gift.imageUrl} alt={gift.name} />
        <span
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold ${
            STATUS_STYLE[gift.status] ?? "bg-black/5 text-[#555]"
          }`}
        >
          {gift.status}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        {gift.category && (
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7c8465]">
            {gift.category}
          </p>
        )}

        <h3 className="mt-2 text-lg font-semibold leading-snug text-[#262626]">
          {gift.name}
        </h3>

        <p className="mt-1 text-sm text-[#666]">
          {gift.priceLabel || "Sem preço"}
        </p>

        {gift.reservedBy && (
          <p className="mt-3 rounded-xl bg-[#efe9df] px-3 py-2 text-sm text-[#444]">
            {gift.status === "Comprado" ? "Comprado por " : "Reservado por "}
            <strong>{gift.reservedBy}</strong>
          </p>
        )}

        {!removed && (
          <div className="mt-auto flex gap-2 pt-5">
            <button
              type="button"
              onClick={onEdit}
              disabled={busy}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-black/10 text-sm font-semibold text-[#444] transition hover:border-[#6d1f32]/40 hover:text-[#6d1f32] disabled:opacity-50"
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
              Editar
            </button>

            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              aria-label={`Remover ${gift.name}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              )}
              Remover
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

