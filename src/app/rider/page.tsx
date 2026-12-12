"use client";

import { RequireRole } from "@/components/RequireRole";
import { useAuth, type User } from "@/context/AuthContext";
import { AppShell, type AppTab } from "@/components/app/AppShell";
import { AlertsTab } from "@/components/app/AlertsTab";
import { ProfileTab } from "@/components/app/ProfileTab";
import { useToast } from "@/components/app/Toast";
import { useUnreadCount } from "@/components/app/useUnreadCount";
import { useHashTab } from "@/components/app/useHashTab";
import { Icon } from "@/components/ui/Icon";
import { DeliveriesTab } from "@/components/rider/DeliveriesTab";
import { EarningsTab } from "@/components/rider/EarningsTab";
import { VehicleSettings } from "@/components/rider/VehicleSettings";

const TABS = ["deliveries", "earnings", "alerts", "profile"] as const;
type Tab = (typeof TABS)[number];

const TITLES: Record<Tab, string> = {
  deliveries: "Deliveries",
  earnings: "Earnings",
  alerts: "Alerts",
  profile: "Profile",
};

function RiderApp({ token, user }: { token: string; user: User }) {
  const [tab, setTab] = useHashTab(TABS, "deliveries");
  const { toast, node } = useToast();
  const { unread, refresh } = useUnreadCount(token);

  const tabs: AppTab<Tab>[] = [
    { id: "deliveries", label: "Deliveries", icon: <Icon name="bike" className="h-5 w-5" /> },
    { id: "earnings", label: "Earnings", icon: <Icon name="chart" className="h-5 w-5" /> },
    { id: "alerts", label: "Alerts", icon: <Icon name="bell" className="h-5 w-5" />, badge: unread },
    { id: "profile", label: "Profile", icon: <Icon name="user" className="h-5 w-5" /> },
  ];

  return (
    <AppShell title={TITLES[tab]} tabs={tabs} active={tab} onChange={setTab} toast={node}>
      {tab === "deliveries" && <DeliveriesTab token={token} toast={toast} />}
      {tab === "earnings" && <EarningsTab token={token} toast={toast} />}
      {tab === "alerts" && <AlertsTab token={token} onRead={refresh} onOpenOrder={() => setTab("deliveries")} />}
      {tab === "profile" && (
        <ProfileTab token={token} user={user} toast={toast} extra={<VehicleSettings token={token} toast={toast} />} />
      )}
    </AppShell>
  );
}

export default function RiderPage() {
  const { token } = useAuth();
  return <RequireRole roles={["rider"]}>{(user) => <RiderApp token={token!} user={user} />}</RequireRole>;
}
