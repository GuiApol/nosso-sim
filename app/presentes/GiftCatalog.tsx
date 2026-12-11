"use client";

import {
  CheckCircle2,
  ExternalLink,
  Gift as GiftIcon,
  LoaderCircle,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

import type { PublicGift, PublicGiftState } from "@/lib/gifts";

type Props = {
  gifts: PublicGift[];
};

const ALL = "Todos";

const STATE_LABEL: Record<Exclude<PublicGiftState, "available">, string> = {
  reserved: "Reservado",
  purchased: "Já presenteado",
};

export function GiftCatalog({ gifts }: Props) {
  const router = useRouter();
  const [category, setCategory] = useState(ALL);
  const [selected, setSelected] = useState<PublicGift | null>(null);
  // Atualiza o cartão na hora, sem esperar o recarregamento da página.
  const [localStates, setLocalStates] = useState<
    Record<string, PublicGiftState>
  >({});

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(gifts.map((gift) => gift.category).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "pt-BR"));

    return unique.length > 1 ? [ALL, ...unique] : [];
  }, [gifts]);

  const visibleGifts = useMemo(() => {
    const withState = gifts.map((gift) => ({
      ...gift,
      state: localStates[gift.id] ?? gift.state,
    }));

    const filtered =
      category === ALL
        ? withState
        : withState.filter((gift) => gift.category === category);

    // Disponíveis primeiro, mantendo a ordem cadastrada.
    return [
      ...filtered.filter((gift) => gift.state === "available"),
      ...filtered.filter((gift) => gift.state !== "available"),
    ];
  }, [gifts, localStates, category]);

  const availableCount = visibleGifts.filter(
    (gift) => gift.state === "available",
  ).length;

  function markUnavailable(id: string) {
    setLocalStates((current) => ({ ...current, [id]: "reserved" }));
    router.refresh();
  }

  return (
    <>
      {categories.length > 0 && (
        <div
          role="group"
          aria-label="Filtrar por categoria"
          className="-mx-6 mb-10 flex gap-3 overflow-x-auto px-6 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
        >
          {categories.map((item) => {
            const active = item === category;

            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "border-[#6d1f32] bg-[#6d1f32] text-white"
                    : "border-black/10 bg-white text-[#444] hover:border-[#6d1f32]/40"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      )}

      <p className="mb-8 text-center text-sm text-[#7a7a7a]" aria-live="polite">
        {availableCount === 1
          ? "1 presente disponível"
          : `${availableCount} presentes disponíveis`}
      </p>

      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:gap-8">
        {visibleGifts.map((gift) => (
          <li key={gift.id}>
            <GiftCard gift={gift} onReserve={() => setSelected(gift)} />
          </li>
        ))}
      </ul>

      {selected && (
        <ReserveDialog
          gift={selected}
          onClose={() => setSelected(null)}
          onReserved={() => markUnavailable(selected.id)}
          onUnavailable={() => markUnavailable(selected.id)}
        />
      )}
    </>
  );
}

function GiftCard({
  gift,
  onReserve,
}: {
  gift: PublicGift;
  onReserve: () => void;
}) {
  const available = gift.state === "available";

  return (
    <article
      className={`flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-black/10 bg-white shadow-lg shadow-black/5 transition ${
        available ? "hover:-translate-y-1 hover:shadow-xl" : ""
      }`}
    >
      <div className="relative aspect-square bg-[#f3efe8]">
        <GiftImage gift={gift} dimmed={!available} />

        {!available && (
          <span className="absolute left-4 top-4 rounded-full bg-[#1f1f1f]/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white backdrop-blur">
            {STATE_LABEL[gift.state as Exclude<PublicGiftState, "available">]}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        {gift.category && (
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#7c8465]">
            {gift.category}
          </p>
        )}

        <h3 className="mt-3 font-[var(--font-heading)] text-3xl font-light leading-tight text-[#1f1f1f]">
          {gift.name}
        </h3>

        {gift.description && (
          <p className="mt-3 line-clamp-3 text-sm leading-7 text-[#666]">
            {gift.description}
          </p>
        )}

        <div className="mt-auto pt-6">
          {gift.priceLabel && (
            <p className="text-sm text-[#7a7a7a]">
              Preço estimado{" "}
              <span className="block font-[var(--font-heading)] text-2xl text-[#1f1f1f]">
                {gift.priceLabel}
              </span>
            </p>
          )}

          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={onReserve}
              disabled={!available}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#6d1f32] px-6 text-sm font-semibold text-white transition hover:bg-[#581827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6d1f32] disabled:cursor-not-allowed disabled:bg-[#d9d3ca] disabled:text-[#7a7a7a]"
            >
              <GiftIcon aria-hidden="true" className="h-4 w-4" />
              {available ? "Reservar presente" : "Indisponível"}
            </button>

            {gift.storeUrl && (
              <a
                href={gift.storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-black/10 px-6 text-sm font-semibold text-[#444] transition hover:border-[#6d1f32]/40 hover:text-[#6d1f32]"
              >
                Ver na loja
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only">(abre em nova aba)</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function GiftImage({ gift, dimmed }: { gift: PublicGift; dimmed: boolean }) {
  const [failed, setFailed] = useState(false);

  if (!gift.imageUrl || failed) {
    return (
      <div className="flex h-full items-center justify-center text-[#6d1f32]/30">
        <GiftIcon aria-hidden="true" className="h-16 w-16" />
      </div>
    );
  }

  return (
    // URLs externas e variadas: <img> evita configurar cada domínio
    // no next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={gift.imageUrl}
      alt={gift.name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-contain p-6 transition ${
        dimmed ? "opacity-50 grayscale" : ""
      }`}
    />
  );
}

type DialogStatus = "form" | "loading" | "success" | "unavailable";

function ReserveDialog({
  gift,
  onClose,
  onReserved,
  onUnavailable,
}: {
  gift: PublicGift;
  onClose: () => void;
  onReserved: () => void;
  onUnavailable: () => void;
}) {
  const [guestName, setGuestName] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<DialogStatus>("form");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const loading = status === "loading";

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onClose();
        return;
      }

      // Mantém o foco do teclado dentro da janela.
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]):not([tabindex="-1"])',
        );

        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [loading, onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    const name = guestName.trim();

    if (name.length < 2) {
      setError("Informe seu nome para reservar.");
      return;
    }

    setStatus("loading");
    setError("");

    try {
      const response = await fetch("/api/presentes/reservar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          giftId: gift.id,
          guestName: name,
          website,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        message?: string;
        unavailable?: boolean;
      };

      if (response.ok && result.success) {
        setStatus("success");
        onReserved();
        return;
      }

      if (result.unavailable) {
        setStatus("unavailable");
        onUnavailable();
        return;
      }

      throw new Error(result.message || "Não foi possível concluir a reserva.");
    } catch (caught) {
      setStatus("form");
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Não foi possível concluir a reserva. Tente novamente.",
      );
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        onClick={() => !loading && onClose()}
        className="absolute inset-0 bg-[#1f1f1f]/55 backdrop-blur-sm"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserve-title"
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white p-7 shadow-2xl sm:max-w-lg sm:rounded-[2rem] sm:p-10"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Fechar"
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full text-[#666] transition hover:bg-black/5 disabled:opacity-40"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        {status === "success" ? (
          <div className="text-center" role="status" aria-live="polite">
            <CheckCircle2
              aria-hidden="true"
              className="mx-auto h-14 w-14 text-[#6d1f32]"
            />

            <h2
              id="reserve-title"
              className="mt-6 font-[var(--font-heading)] text-4xl font-light text-[#1f1f1f]"
            >
              Presente reservado!
            </h2>

            <p className="mx-auto mt-4 max-w-sm leading-7 text-[#666]">
              Muito obrigado pelo carinho. O <strong>{gift.name}</strong>{" "}
              agora está reservado em seu nome.
              {gift.storeUrl
                ? " Você pode comprá-lo na loja indicada ou onde preferir."
                : ""}
            </p>

            <div className="mt-8 flex flex-col gap-3">
              {gift.storeUrl && (
                <a
                  href={gift.storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#6d1f32] px-6 text-sm font-semibold text-white transition hover:bg-[#581827]"
                >
                  Ir para a loja
                  <ExternalLink aria-hidden="true" className="h-4 w-4" />
                  <span className="sr-only">(abre em nova aba)</span>
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-black/10 px-6 text-sm font-semibold text-[#444] transition hover:border-[#6d1f32]/40 hover:text-[#6d1f32]"
              >
                Voltar à lista
              </button>
            </div>
          </div>
        ) : status === "unavailable" ? (
          <div className="text-center" role="alert">
            <h2
              id="reserve-title"
              className="font-[var(--font-heading)] text-4xl font-light text-[#1f1f1f]"
            >
              Alguém foi mais rápido
            </h2>

            <p className="mx-auto mt-4 max-w-sm leading-7 text-[#666]">
              O <strong>{gift.name}</strong> acabou de ser reservado por outra
              pessoa. Que tal escolher outro presente da lista?
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#6d1f32] px-6 text-sm font-semibold text-white transition hover:bg-[#581827]"
            >
              Ver outros presentes
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#7c8465]">
              Reservar presente
            </p>

            <h2
              id="reserve-title"
              className="mt-3 pr-10 font-[var(--font-heading)] text-4xl font-light leading-tight text-[#1f1f1f]"
            >
              {gift.name}
            </h2>

            {gift.priceLabel && (
              <p className="mt-2 text-sm text-[#7a7a7a]">
                Preço estimado: {gift.priceLabel}
              </p>
            )}

            <label
              htmlFor="guest-name"
              className="mt-8 block text-sm font-semibold text-[#2b2b2b]"
            >
              Seu nome
            </label>

            <input
              ref={inputRef}
              id="guest-name"
              name="guestName"
              type="text"
              autoComplete="name"
              maxLength={80}
              required
              value={guestName}
              disabled={loading}
              onChange={(event) => setGuestName(event.target.value)}
              placeholder="Como os noivos te conhecem"
              className="mt-3 min-h-14 w-full rounded-2xl border border-black/10 bg-[#f8f6f2] px-5 text-[#1f1f1f] outline-none transition-colors placeholder:text-[#999] focus:border-[#6d1f32] disabled:cursor-not-allowed disabled:opacity-60"
            />

            {/* Campo invisível contra robôs. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="website">Não preencha este campo</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>

            <p className="mt-3 text-xs leading-6 text-[#888]">
              Seu nome fica visível apenas para os noivos. Os outros
              convidados só verão que o presente foi reservado.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="mt-8 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[#6d1f32] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#581827] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6d1f32] disabled:cursor-wait disabled:opacity-70"
            >
              {loading ? (
                <>
                  <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
                  Reservando...
                </>
              ) : (
                "Confirmar reserva"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
