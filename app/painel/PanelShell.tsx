import Link from "next/link";
import { ExternalLink } from "lucide-react";

type Tab = "convidados" | "presentes" | "reservas";

const TABS: { id: Tab; label: string; href: string }[] = [
  { id: "convidados", label: "Convidados", href: "/painel" },
  { id: "presentes", label: "Presentes", href: "/painel/presentes" },
  { id: "reservas", label: "Reservas", href: "/painel/reservas" },
];

type PanelShellProps = {
  active: Tab;
  description: string;
  children: React.ReactNode;
};

export function PanelShell({
  active,
  description,
  children,
}: PanelShellProps) {
  return (
    <main className="min-h-screen bg-[#f8f6f2] px-5 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-6 border-b border-black/10 pb-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#7c8465]">
              Nosso Sim
            </p>

            <h1 className="mt-3 font-[var(--font-heading)] text-5xl font-light text-[#1f1f1f]">
              Painel dos noivos
            </h1>

            <p className="mt-3 text-[#666]">{description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={active === "convidados" ? "/" : "/presentes"}
              target="_blank"
              className="inline-flex items-center gap-2 rounded-full border border-black/10 px-6 py-3 text-sm font-semibold text-[#444] transition hover:border-[#6d1f32]/40 hover:text-[#6d1f32]"
            >
              Ver site
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </Link>

            <form action="/api/dashboard/logout" method="post">
              <button
                type="submit"
                className="rounded-full border border-[#6d1f32] px-7 py-3 text-sm font-semibold text-[#6d1f32] transition hover:bg-[#6d1f32] hover:text-white"
              >
                Sair
              </button>
            </form>
          </div>
        </header>

        <nav
          aria-label="Seções do painel"
          className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0"
        >
          {TABS.map((tab) => {
            const current = tab.id === active;

            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={`shrink-0 rounded-full px-6 py-3 text-sm font-semibold transition ${
                  current
                    ? "bg-[#6d1f32] text-white"
                    : "bg-white text-[#555] hover:text-[#6d1f32]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {children}
      </div>
    </main>
  );
}
