
"use client";

import { Check, Copy, Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";

const PIX_KEY =
"00020126990014br.gov.bcb.pix01363c30a0c9-d7df-49fe-b397-9dbc02baff8d0237Cofrinho de Raul Guilherme Lima Da Co5204000053039865802BR5925Raul Guilherme Lima Da Co6007Camocim61086240000062270523COFRVjIwMVMxMlRLMDAwMDI63040B00"
export function PixCard() {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function copyPixKey() {
    setError("");

    try {
      await navigator.clipboard.writeText(PIX_KEY);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      setCopied(true);

      timeoutRef.current = setTimeout(() => {
        setCopied(false);
        timeoutRef.current = null;
      }, 2500);
    } catch {
      setCopied(false);
      setError(
        "Não foi possível copiar o código. Tente selecioná-lo manualmente."
      );
    }
  }

  return (
    <article className="overflow-hidden rounded-[2rem] border border-black/10 bg-white shadow-2xl shadow-black/10">
      <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
        <div className="flex min-h-[360px] items-center justify-center bg-[#6d1f32] p-8 text-white sm:p-10">
          <div className="w-full text-center">
            <div className="mx-auto flex aspect-square max-w-[230px] items-center justify-center rounded-[1.75rem] border border-white/20 bg-white p-3 shadow-xl shadow-black/10">
              <Image
                src="/images/pix/qr-code.png"
                alt="QR Code PIX para presentear Guilherme e Raul"
                width={220}
                height={220}
                className="mx-auto rounded-xl"
              />
            </div>

            <p className="mx-auto mt-7 max-w-xs text-sm leading-7 text-white/75">
              Escaneie o QR Code ou copie o código PIX ao lado.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center p-8 sm:p-10 lg:p-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6d1f32]/10 text-[#6d1f32]">
            <Heart aria-hidden="true" className="h-5 w-5" />
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.35em] text-[#7c8465]">
            PIX Copia e Cola
          </p>

          <h3 className="mt-4 font-[var(--font-heading)] text-4xl font-light text-[#1f1f1f]">
            Com carinho
          </h3>

          <p className="mt-5 leading-8 text-[#666]">
            Contribuir é totalmente opcional.
            <br />
            Sua presença continua sendo o que realmente importa para nós.
          </p>

          <div className="mt-8">
            <p className="text-sm font-semibold text-[#2b2b2b]">
              Código PIX
            </p>

            <div className="mt-3 max-h-32 overflow-y-auto rounded-2xl border border-black/10 bg-[#f8f6f2] px-5 py-4">
              <code
                id="pix-key"
                className="block break-all text-xs leading-6 text-[#2c2c2c] sm:text-sm"
              >
                {PIX_KEY}
              </code>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={copyPixKey}
            className="group mt-6 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[#6d1f32] px-8 text-sm font-semibold text-white transition duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#581827] hover:shadow-lg hover:shadow-[#6d1f32]/20 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6d1f32]"
          >
            <span
              key={copied ? "success" : "copy"}
              className="inline-flex items-center gap-3"
            >
              {copied ? (
                <>
                  <Check
                    aria-hidden="true"
                    className="h-5 w-5 animate-[pix-check-in_250ms_ease-out_both]"
                  />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="h-5 w-5" />
                  Copiar código PIX
                </>
              )}
            </span>
          </button>

          <div
            aria-live="polite"
            className={`mt-5 text-center text-sm font-medium transition-all duration-300 ${
              copied
                ? "translate-y-0 opacity-100 text-[#6d1f32]"
                : "translate-y-1 opacity-0"
            }`}
          >
            🤍 Obrigado por fazer parte da nossa história.
          </div>
        </div>
      </div>
    </article>
  );
}