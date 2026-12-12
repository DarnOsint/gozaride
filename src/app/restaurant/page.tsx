"use client";

import { useState } from "react";
import { RequireRole } from "@/components/RequireRole";
import { useAuth, type User } from "@/context/AuthContext";
import { AppShell, type AppTab } from "@/components/app/AppShell";
import { AlertsTab } from "@/components/app/AlertsTab";
import { ProfileTab } from "@/components/app/ProfileTab";
import { useToast } from "@/components/app/Toast";
import { useUnreadCount } from "@/components/app/useUnreadCount";
import { useHashTab } from "@/components/app/useHashTab";
import { Icon } from "@/components/ui/Icon";
import { OrdersTab } from "@/components/restaurant/OrdersTab";
import { MenuTab } from "@/components/restaurant/MenuTab";
import { StoreSettings } from "@/components/restaurant/StoreSettings";

const TABS = ["orders", "menu", "alerts", "profile"] as const;
type Tab = (typeof TABS)[number];

const TITLES: Record<Tab, string> = {
  orders: "Orders",
  menu: "Menu",
  alerts: "Alerts",
  profile: "Profile",
};

function RestaurantApp({ token, user }: { token: string; user: User }) {
  const [tab, setTab] = useHashTab(TABS, "orders");
  const [focusOrder, setFocusOrder] = useState<string | null>(null);
  const { toast, node } = useToast();
  const { unread, refresh } = useUnreadCount(token);

  const tabs: AppTab<Tab>[] = [
    { id: "orders", label: "Orders", icon: <Icon name="receipt" className="h-5 w-5" /> },
    { id: "menu", label: "Menu", icon: <Icon name="menu" className="h-5 w-5" /> },
    { id: "alerts", label: "Alerts", icon: <Icon name="bell" className="h-5 w-5" />, badge: unread },
    { id: "profile", label: "Profile", icon: <Icon name="user" className="h-5 w-5" /> },
  ];

  return (
    <AppShell title={TITLES[tab]} tabs={tabs} active={tab} onChange={setTab} toast={node}>
      {tab === "orders" && (
        <OrdersTab token={token} toast={toast} focusOrderId={focusOrder} onFocusHandled={() => setFocusOrder(null)} />
      )}
      {tab === "menu" && <MenuTab token={token} toast={toast} />}
      {tab === "alerts" && (
        <AlertsTab
          token={token}
          onRead={refresh}
          onOpenOrder={(orderId) => {
            setFocusOrder(orderId);
            setTab("orders");
          }}
        />
      )}
      {tab === "profile" && (
        <ProfileTab token={token} user={user} toast={toast} extra={<StoreSettings token={token} toast={toast} />} />
      )}
    </AppShell>
  );
}

export default function RestaurantPage() {
  const { token } = useAuth();
  return <RequireRole roles={["restaurant"]}>{(user) => <RestaurantApp token={token!} user={user} />}</RequireRole>;
}
