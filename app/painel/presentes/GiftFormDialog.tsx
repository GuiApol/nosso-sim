"use client";

import {
  CheckCircle2,
  ChevronDown,
  Link2,
  LoaderCircle,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent } from "react";

import { adminRequest } from "../admin-client";
import type { ManagedGift } from "./GiftManager";
import { Thumb } from "./Thumb";

type FormState = {
  name: string;
  category: string;
  price: string;
  description: string;
  imageUrl: string;
  storeUrl: string;
};

type Lookup =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "found"; missing: string[] }
  | { state: "failed"; message: string };

type Preview = {
  name?: string;
  imageUrl?: string;
  price?: string;
  description?: string;
  storeUrl?: string;
};

// Dados trazidos pelo botão "+ Lista Nosso Sim" do navegador.
export type GiftPrefill = {
  name: string;
  imageUrl: string;
  price: string;
  storeUrl: string;
};

const isLink = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

function missingFields(data: { name?: string; imageUrl?: string; price?: string }) {
  return [
    !data.name && "nome",
    !data.imageUrl && "foto",
    !data.price && "preço",
  ].filter(Boolean) as string[];
}

export function GiftFormDialog({
  gift,
  prefill,
  categories,
  onClose,
  onSaved,
}: {
  gift: ManagedGift | null;
  prefill?: GiftPrefill | null;
  categories: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const editing = gift !== null;
  const fromButton = !editing && Boolean(prefill);

  const [form, setForm] = useState<FormState>({
    name: gift?.name ?? prefill?.name ?? "",
    category: gift?.category ?? "",
    price: gift?.price ?? prefill?.price ?? "",
    description: gift?.description ?? "",
    imageUrl: gift?.imageUrl ?? prefill?.imageUrl ?? "",
    storeUrl: gift?.storeUrl ?? prefill?.storeUrl ?? "",
  });
  const [lookup, setLookup] = useState<Lookup>(
    fromButton
      ? { state: "found", missing: missingFields(prefill ?? {}) }
      : { state: "idle" },
  );
  // No cadastro novo, os campos aparecem depois de buscar o link
  // (ou ao escolher preencher à mão).
  const [showFields, setShowFields] = useState(editing || fromButton);
  const [showImageField, setShowImageField] = useState(
    fromButton && !prefill?.imageUrl,
  );
  const [showDetails, setShowDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const linkRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const busy = saving || lookup.state === "loading";

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (editing || fromButton ? nameRef : linkRef).current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [saving, onClose]);

  function update(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function findProduct(url: string) {
    if (!isLink(url)) {
      setLookup({
        state: "failed",
        message: "Cole o link completo da página do produto (começando com https://).",
      });
      return;
    }

    setLookup({ state: "loading" });
    setError("");

    const result = await adminRequest("/api/painel/presentes/preview", "POST", {
      url,
    });

    setShowFields(true);

    if (!result.success) {
      setLookup({ state: "failed", message: result.message });
      setShowImageField(true);
      setTimeout(() => nameRef.current?.focus(), 0);
      return;
    }

    const preview = (result.data.preview ?? {}) as Preview;

    setForm((current) => ({
      ...current,
      storeUrl: url,
      name: preview.name || current.name,
      imageUrl: preview.imageUrl || current.imageUrl,
      price: preview.price || current.price,
      description: current.description || preview.description || "",
    }));

    setShowImageField(!preview.imageUrl);
    setLookup({ state: "found", missing: missingFields(preview) });
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").trim();

    if (isLink(text)) {
      event.preventDefault();
      update("storeUrl", text);
      void findProduct(text);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    if (!showFields) {
      void findProduct(form.storeUrl.trim());
      return;
    }

    if (!form.name.trim()) {
      setError("Informe o nome do presente.");
      nameRef.current?.focus();
      return;
    }

    if (!isLink(form.imageUrl)) {
      setShowImageField(true);
      setError("Falta a foto: cole o endereço da imagem do produto.");
      return;
    }

    setSaving(true);
    setError("");

    const result = gift
      ? await adminRequest(
          `/api/painel/presentes/${encodeURIComponent(gift.id)}`,
          "PUT",
          form,
        )
      : await adminRequest("/api/painel/presentes", "POST", form);

    setSaving(false);

    if (result.success) {
      onSaved(
        gift
          ? `"${form.name.trim()}" foi atualizado.`
          : `"${form.name.trim()}" foi cadastrado e já aparece na lista.`,
      );
    } else {
      setError(result.message);
    }
  }

  const inputClass =
    "mt-2 min-h-12 w-full rounded-2xl border border-black/10 bg-[#f8f6f2] px-4 text-[#1f1f1f] outline-none transition placeholder:text-[#999] focus:border-[#6d1f32] disabled:opacity-60";
  const labelClass = "block text-sm font-semibold text-[#2b2b2b]";
  const linkButtonClass =
    "text-sm font-semibold text-[#6d1f32] underline-offset-4 hover:underline";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        onClick={() => !saving && onClose()}
        className="absolute inset-0 bg-[#1f1f1f]/55 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-form-title"
        className="relative max-h-[94vh] w-full overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-2xl sm:max-w-2xl sm:rounded-[2rem] sm:p-9"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Fechar"
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full text-[#666] transition hover:bg-black/5 disabled:opacity-40"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        <h2
          id="gift-form-title"
          className="pr-12 font-[var(--font-heading)] text-4xl font-light text-[#1f1f1f]"
        >
          {editing ? "Editar presente" : "Novo presente"}
        </h2>

        <form onSubmit={handleSubmit} noValidate className="mt-7">
          {/* 1. Link do produto */}
          <label htmlFor="gift-store" className={labelClass}>
            Link do produto
          </label>

          <div className="mt-2 flex gap-2">
            <div className="relative flex-1">
              <Link2
                aria-hidden="true"
                className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#999]"
              />
              <input
                ref={linkRef}
                id="gift-store"
                type="url"
                inputMode="url"
                value={form.storeUrl}
                disabled={busy}
                onPaste={handlePaste}
                onChange={(event) => update("storeUrl", event.target.value)}
                placeholder="Cole aqui o link da loja"
                className="min-h-12 w-full rounded-2xl border border-black/10 bg-[#f8f6f2] pl-12 pr-4 text-[#1f1f1f] outline-none transition placeholder:text-[#999] focus:border-[#6d1f32] disabled:opacity-60"
              />
            </div>

            <button
              type="button"
              onClick={() => findProduct(form.storeUrl.trim())}
              disabled={busy || !form.storeUrl.trim()}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#1f1f1f] px-5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-40"
            >
              {lookup.state === "loading" ? (
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : null}
              {lookup.state === "loading" ? "Buscando" : "Buscar"}
            </button>
          </div>

          <div aria-live="polite" className="mt-2 min-h-6 text-sm leading-6">
            {lookup.state === "idle" && !editing && (
              <p className="text-[#888]">
                Copie o endereço da página do produto e cole aqui. Nós
                preenchemos o nome, a foto e o preço para você conferir.
              </p>
            )}
            {lookup.state === "loading" && (
              <p className="text-[#666]">Lendo a página da loja…</p>
            )}
            {lookup.state === "found" && (
              <p className="flex items-start gap-2 text-[#4f5640]">
                <CheckCircle2 aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
                <span>
                  {fromButton ? "Dados trazidos da loja." : "Produto encontrado."}{" "}
                  Confira abaixo
                  {lookup.missing.length > 0
                    ? ` e complete: ${lookup.missing.join(", ")}.`
                    : "."}
                </span>
              </p>
            )}
            {lookup.state === "failed" && (
              <p className="text-amber-800">{lookup.message}</p>
            )}
          </div>

          {!showFields && (
            <button
              type="button"
              onClick={() => {
                setShowFields(true);
                setShowImageField(true);
                setTimeout(() => nameRef.current?.focus(), 0);
              }}
              className={`mt-3 ${linkButtonClass}`}
            >
              Não tem link? Preencher à mão
            </button>
          )}

          {/* 2. Dados do presente */}
          {showFields && (
            <div className="mt-6 border-t border-black/10 pt-6">
              <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
                <div className="h-40 overflow-hidden rounded-2xl border border-black/10 bg-[#f3efe8]">
                  <Thumb src={isLink(form.imageUrl) ? form.imageUrl.trim() : ""} alt="Foto do presente" />
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="gift-name" className={labelClass}>
                      Nome
                    </label>
                    <input
                      ref={nameRef}
                      id="gift-name"
                      value={form.name}
                      maxLength={120}
                      disabled={saving}
                      onChange={(event) => update("name", event.target.value)}
                      placeholder="Ex.: Jogo de panelas"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="gift-price" className={labelClass}>
                      Preço estimado
                    </label>
                    <input
                      id="gift-price"
                      inputMode="decimal"
                      value={form.price}
                      maxLength={40}
                      disabled={saving}
                      onChange={(event) => update("price", event.target.value)}
                      placeholder="Ex.: 349,90"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {showImageField ? (
                <div className="mt-5">
                  <label htmlFor="gift-image" className={labelClass}>
                    Endereço da foto
                  </label>
                  <input
                    id="gift-image"
                    type="url"
                    value={form.imageUrl}
                    disabled={saving}
                    onChange={(event) => update("imageUrl", event.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs leading-5 text-[#888]">
                    Na loja, clique com o botão direito na foto do produto e
                    escolha “Copiar endereço da imagem”.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowImageField(true)}
                  className={`mt-3 ${linkButtonClass}`}
                >
                  Trocar foto
                </button>
              )}

              <div className="mt-6 rounded-2xl border border-black/10">
                <button
                  type="button"
                  aria-expanded={showDetails}
                  aria-controls="gift-details"
                  onClick={() => setShowDetails((value) => !value)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#444]"
                >
                  <span>
                    Mais detalhes{" "}
                    <span className="font-normal text-[#888]">
                      (opcional
                      {form.category || form.description ? " · preenchido" : ""})
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-5 w-5 transition ${showDetails ? "rotate-180" : ""}`}
                  />
                </button>

                {showDetails && (
                  <div id="gift-details" className="space-y-4 border-t border-black/10 px-5 py-5">
                    <div>
                      <label htmlFor="gift-category" className={labelClass}>
                        Categoria
                      </label>
                      <input
                        id="gift-category"
                        list="gift-categories"
                        value={form.category}
                        maxLength={60}
                        disabled={saving}
                        onChange={(event) => update("category", event.target.value)}
                        placeholder="Escolha ou digite (ex.: Cozinha)"
                        className={inputClass}
                      />
                      <datalist id="gift-categories">
                        {categories.map((category) => (
                          <option key={category} value={category} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label htmlFor="gift-description" className={labelClass}>
                        Descrição
                      </label>
                      <textarea
                        id="gift-description"
                        rows={3}
                        value={form.description}
                        maxLength={600}
                        disabled={saving}
                        onChange={(event) => update("description", event.target.value)}
                        placeholder="Cor, tamanho ou um recado para os convidados"
                        className={`${inputClass} resize-none py-3`}
                      />
                      <p className="mt-1 text-right text-xs text-[#999]">
                        {form.description.length}/600
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-12 rounded-full border border-black/10 px-7 text-sm font-semibold text-[#555] transition hover:border-black/30 disabled:opacity-50"
            >
              Cancelar
            </button>

            {showFields && (
              <button
                type="submit"
                disabled={busy}
                aria-busy={saving}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#6d1f32] px-8 text-sm font-semibold text-white transition hover:bg-[#581827] disabled:cursor-wait disabled:opacity-70"
              >
                {saving && (
                  <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
                )}
                {saving
                  ? "Salvando..."
                  : editing
                    ? "Salvar alterações"
                    : "Cadastrar presente"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
