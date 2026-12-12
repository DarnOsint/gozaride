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
import { OrderFoodTab } from "@/components/customer/OrderFoodTab";
import { MyOrdersTab } from "@/components/customer/MyOrdersTab";
import { saveCart } from "@/components/customer/cart";

const TABS = ["food", "orders", "alerts", "profile"] as const;
type Tab = (typeof TABS)[number];

const TITLES: Record<Tab, string> = {
  food: "Order food",
  orders: "My orders",
  alerts: "Alerts",
  profile: "Profile",
};

function CustomerApp({ token, user }: { token: string; user: User }) {
  const [tab, setTab] = useHashTab(TABS, "food");
  const [focusOrder, setFocusOrder] = useState<string | null>(null);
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
      {tab === "food" && (
        <OrderFoodTab
          token={token}
          toast={toast}
          onOrderPlaced={(orderId) => {
            setFocusOrder(orderId);
            setTab("orders");
          }}
        />
      )}
      {tab === "orders" && (
        <MyOrdersTab
          token={token}
          toast={toast}
          focusOrderId={focusOrder}
          onFocusHandled={() => setFocusOrder(null)}
          onReorder={(order) => {
            // Hand the old order's items to Order food as a cart in progress.
            saveCart({
              restaurantId: order.restaurant_id,
              items: Object.fromEntries(order.items.map((line) => [line.menu_item_id, line.quantity])),
            });
            setTab("food");
          }}
        />
      )}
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
      {tab === "profile" && <ProfileTab token={token} user={user} toast={toast} />}
    </AppShell>
  );
}

export default function CustomerPage() {
  const { token } = useAuth();
  return <RequireRole roles={["customer"]}>{(user) => <CustomerApp token={token!} user={user} />}</RequireRole>;
}
