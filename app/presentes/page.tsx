import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Gift } from "lucide-react";

import { getPublicGifts, type PublicGift } from "@/lib/gifts";
import { Footer } from "@/sections/Footer";
import { PixCard } from "@/sections/Gifts/PixCard";

import { GiftCatalog } from "./GiftCatalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lista de presentes",
  description:
    "Escolha um presente para Guilherme e Raul ou contribua pelo PIX.",
  alternates: {
    canonical: "/presentes",
  },
};

async function loadGifts(): Promise<PublicGift[] | null> {
  try {
    return await getPublicGifts();
  } catch (error) {
    console.error("Erro ao carregar presentes:", error);
    return null;
  }
}

export default async function PresentesPage() {
  const gifts = await loadGifts();

  return (
    <>
      <header className="border-b border-black/5 bg-[#f8f6f2]">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 sm:px-8 lg:px-12">
          <Link href="/" aria-label="Voltar para a página inicial">
            <Image
              src="/images/logo/logo.png"
              alt="Guilherme e Raul"
              width={190}
              height={90}
              priority
              className="h-auto w-[120px] sm:w-[140px]"
            />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#6d1f32]/30 px-5 text-sm font-semibold text-[#6d1f32] transition hover:bg-[#6d1f32] hover:text-white"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Voltar ao site
          </Link>
        </div>
      </header>

      <main className="bg-[#f8f6f2]">
        <section className="px-6 pb-10 pt-16 sm:px-8 lg:px-12 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#6d1f32]/10 text-[#6d1f32]">
              <Gift aria-hidden="true" className="h-6 w-6" />
            </div>

            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.42em] text-[#7c8465] sm:text-sm">
              Lista de presentes
            </p>

            <h1 className="mt-5 font-[var(--font-heading)] text-5xl font-light leading-tight text-[#1f1f1f] sm:text-6xl">
              Um carinho para o nosso novo lar
            </h1>

            <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-[#5f5f5f] sm:text-lg">
              Sua presença já é o nosso maior presente. Se quiser nos
              presentear, escolha um item abaixo e clique em{" "}
              <strong className="font-semibold text-[#2b2b2b]">
                Reservar
              </strong>
              . Assim ninguém compra o mesmo presente que você.
            </p>
          </div>
        </section>

        <section
          aria-label="Presentes"
          className="px-6 pb-24 sm:px-8 lg:px-12"
        >
          <div className="mx-auto max-w-7xl">
            {gifts === null ? (
              <CatalogMessage
                title="Não conseguimos carregar a lista agora."
                text="Tente atualizar a página em alguns instantes. Se preferir, você pode contribuir pelo PIX logo abaixo."
              />
            ) : gifts.length === 0 ? (
              <CatalogMessage
                title="Nossa lista está sendo preparada."
                text="Em breve os presentes aparecerão aqui. Enquanto isso, o PIX abaixo continua disponível."
              />
            ) : (
              <GiftCatalog gifts={gifts} />
            )}
          </div>
        </section>

        <section
          id="pix"
          className="bg-[#efe9df] px-6 py-24 sm:px-8 lg:px-12"
        >
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.42em] text-[#7c8465] sm:text-sm">
              Outra forma de presentear
            </p>

            <h2 className="mt-5 font-[var(--font-heading)] text-4xl font-light leading-tight text-[#1f1f1f] sm:text-5xl">
              Prefere contribuir pelo PIX?
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-[#5f5f5f]">
              Toda contribuição será recebida com muito carinho e nos
              ajudará a construir novas memórias nesta etapa.
            </p>
          </div>

          <div className="mx-auto mt-12 max-w-3xl">
            <PixCard />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

function CatalogMessage({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-2xl rounded-[2rem] border border-black/10 bg-white px-8 py-14 text-center shadow-lg shadow-black/5">
      <p className="font-[var(--font-heading)] text-3xl font-light text-[#1f1f1f]">
        {title}
      </p>
      <p className="mx-auto mt-4 max-w-md leading-7 text-[#666]">{text}</p>
      <a
        href="#pix"
        className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-[#6d1f32] px-7 text-sm font-semibold text-white transition hover:bg-[#581827]"
      >
        Ver PIX
      </a>
    </div>
  );
}
