"use client";

import { useCallback, useEffect, useState } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/client";
import { useToast } from "@/components/app/Toast";
import { useHashTab } from "@/components/app/useHashTab";
import { ChangePasswordSheet } from "@/components/app/AccountSheets";
import { AdminShell, type AdminSection } from "@/components/admin/AdminShell";
import { OverviewSection, type Analytics } from "@/components/admin/OverviewSection";
import { OrdersSection } from "@/components/admin/OrdersSection";
import { UsersSection } from "@/components/admin/UsersSection";
import { RestaurantsSection, RidersSection } from "@/components/admin/PartnersSections";
import { MessagesSection, PayoutsSection, PricingSection } from "@/components/admin/MoneySections";

const SECTIONS = ["overview", "orders", "users", "restaurants", "riders", "payouts", "pricing", "messages"] as const;
type Section = (typeof SECTIONS)[number];

const TITLES: Record<Section, string> = {
  overview: "Overview",
  orders: "Orders",
  users: "Users",
  restaurants: "Restaurants",
  riders: "Riders",
  payouts: "Payouts",
  pricing: "Pricing",
  messages: "Messages",
};

function AdminConsole({ token }: { token: string }) {
  const [section, setSection] = useHashTab(SECTIONS, "overview");
  const [orderFilter, setOrderFilter] = useState<string | undefined>(undefined);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const { toast, node } = useToast();

  // Headline numbers feed the overview and the sidebar badges.
  const refresh = useCallback(async () => {
    const [a, r] = await Promise.allSettled([
      api<Analytics>("/api/admin/analytics", { token }),
      api<{ ssp_per_usd: number }>("/api/rates", {}),
    ]);
    if (a.status === "fulfilled") setAnalytics(a.value);
    setRate(r.status === "fulfilled" ? r.value.ssp_per_usd : null);
  }, [token]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const sections: AdminSection<Section>[] = [
    { id: "overview", label: "Overview", icon: "chart" },
    { id: "orders", label: "Orders", icon: "receipt", badge: analytics?.orders.active },
    { id: "users", label: "Users", icon: "user" },
    { id: "restaurants", label: "Restaurants", icon: "store" },
    { id: "riders", label: "Riders", icon: "bike" },
    { id: "payouts", label: "Payouts", icon: "wallet", badge: analytics?.payouts.pending },
    { id: "pricing", label: "Pricing", icon: "cash", badge: rate === null && analytics ? 1 : undefined },
    { id: "messages", label: "Messages", icon: "mail" },
  ];

  function go(next: Section, filter?: string) {
    if (next === "orders") setOrderFilter(filter);
    setSection(next);
  }

  return (
    <AdminShell
      sections={sections}
      active={section}
      onChange={(s) => go(s)}
      title={TITLES[section]}
      toast={node}
      onChangePassword={() => setChangingPassword(true)}
      actions={
        <span className="hidden items-center gap-2 text-xs text-white/45 sm:flex">
          <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" aria-hidden />
          Live · refreshes every 30s
        </span>
      }
    >
      {section === "overview" && <OverviewSection data={analytics} rate={rate} go={go} />}
      {section === "orders" && <OrdersSection key={orderFilter ?? "default"} token={token} toast={toast} initialFilter={orderFilter} onChanged={refresh} />}
      {section === "users" && <UsersSection token={token} toast={toast} />}
      {section === "restaurants" && <RestaurantsSection token={token} toast={toast} />}
      {section === "riders" && <RidersSection token={token} toast={toast} onOpenOrders={() => go("orders", "out_for_delivery")} />}
      {section === "payouts" && <PayoutsSection token={token} toast={toast} onChanged={refresh} />}
      {section === "pricing" && <PricingSection token={token} toast={toast} onChanged={refresh} />}
      {section === "messages" && <MessagesSection token={token} toast={toast} roleCounts={analytics?.users.by_role ?? {}} />}
      {changingPassword && <ChangePasswordSheet token={token} toast={toast} onClose={() => setChangingPassword(false)} />}
    </AdminShell>
  );
}

export default function AdminPage() {
  const { token } = useAuth();
  return <RequireRole roles={["admin"]}>{() => <AdminConsole token={token!} />}</RequireRole>;
}
