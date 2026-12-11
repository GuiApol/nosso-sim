import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  MessageCircle,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";

import {
  DASHBOARD_COOKIE_NAME,
  verifyDashboardSession,
} from "@/lib/dashboard-auth";
import {
  getDashboardResponses,
} from "@/lib/dashboard-data";

import { DashboardTable } from "./DashboardTable";
import { PanelShell } from "./PanelShell";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const cookieStore = await cookies();

  const session = cookieStore.get(
    DASHBOARD_COOKIE_NAME,
  )?.value;

  if (!verifyDashboardSession(session)) {
    redirect("/painel/login");
  }

  const responses =
    await getDashboardResponses();

  const confirmedResponses =
    responses.filter(
      (item) =>
        item.attendance
          .trim()
          .toLowerCase() === "sim",
    );

  const declinedResponses =
    responses.filter(
      (item) =>
        item.attendance
          .trim()
          .toLowerCase() === "não" ||
        item.attendance
          .trim()
          .toLowerCase() === "nao",
    );

  const confirmedPeople =
    confirmedResponses.reduce(
      (total, item) =>
        total + 1 + Number(item.guests || 0),
      0,
    );

  return (
    <PanelShell
      active="convidados"
      description="Acompanhe as respostas recebidas pelo convite."
    >
      <section className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<MessageCircle />}
          label="Respostas"
          value={responses.length}
        />

        <StatCard
          icon={<UserRoundCheck />}
          label="Confirmaram"
          value={confirmedResponses.length}
        />

        <StatCard
          icon={<CheckCircle2 />}
          label="Pessoas confirmadas"
          value={confirmedPeople}
        />

        <StatCard
          icon={<UserRoundX />}
          label="Não poderão ir"
          value={declinedResponses.length}
        />
      </section>

      <DashboardTable responses={responses} />
    </PanelShell>
  );
}

type StatCardProps = {
  icon: React.ReactNode;
  label: string;
  value: number;
};

function StatCard({
  icon,
  label,
  value,
}: StatCardProps) {
  return (
    <article className="rounded-[1.75rem] border border-black/10 bg-white p-6 shadow-lg shadow-black/5">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#6d1f32]/10 text-[#6d1f32]">
        {icon}
      </div>

      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.24em] text-[#7c8465]">
        {label}
      </p>

      <p className="mt-2 font-[var(--font-heading)] text-5xl text-[#1f1f1f]">
        {value}
      </p>
    </article>
  );
}
