"use client";

import { useState } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth, type User } from "@/context/AuthContext";
import { AppShell, type AppTab } from "@/components/app/AppShell";
import { AlertsTab } from "@/components/app/AlertsTab";
import { ProfileTab } from "@/components/app/ProfileTab";
import { useToast } from "@/components/app/Toast";
import { useUnreadCount } from "@/components/app/useUnreadCount";
import { Icon } from "@/components/ui/Icon";
import { OrderFoodTab } from "@/components/customer/OrderFoodTab";
import { MyOrdersTab } from "@/components/customer/MyOrdersTab";

type Tab = "food" | "orders" | "alerts" | "profile";

const TITLES: Record<Tab, string> = {
  food: "Order food",
  orders: "My orders",
  alerts: "Alerts",
  profile: "Profile",
};

function CustomerApp({ token, user }: { token: string; user: User }) {
  const [tab, setTab] = useState<Tab>("food");
  const { toast, node } = useToast();
  const { unread, refresh } = useUnreadCount(token);

  const tabs: AppTab<Tab>[] = [
    { id: "food", label: "Order food", icon: <Icon name="food" className="h-5 w-5" /> },
    { id: "orders", label: "My orders", icon: <Icon name="receipt" className="h-5 w-5" /> },
    { id: "alerts", label: "Alerts", icon: <Icon name="bell" className="h-5 w-5" />, badge: unread },
    { id: "profile", label: "Profile", icon: <Icon name="user" className="h-5 w-5" /> },
  ];

  return (
    <AppShell title={TITLES[tab]} tabs={tabs} active={tab} onChange={setTab} toast={node}>
      {tab === "food" && <OrderFoodTab token={token} toast={toast} onOrderPlaced={() => setTab("orders")} />}
      {tab === "orders" && <MyOrdersTab token={token} toast={toast} />}
      {tab === "alerts" && <AlertsTab token={token} onRead={refresh} />}
      {tab === "profile" && <ProfileTab token={token} user={user} toast={toast} />}
    </AppShell>
  );
}

export default function CustomerPage() {
  const { token } = useAuth();
  return <RequireRole roles={["customer"]}>{(user) => <CustomerApp token={token!} user={user} />}</RequireRole>;
}
