"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, money, ssp } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, ErrorNote, INPUT, Sheet, Spinner, errorText } from "@/components/app/ui";

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price_usd: number;
  price_ssp: number;
  category: string;
  image_url: string | null;
  stock_quantity: number;
  is_active: boolean;
};

type ItemForm = {
  name: string;
  description: string;
  price_usd: string;
  category: string;
  image_url: string;
  stock_quantity: string;
  is_active: boolean;
};

const CATEGORIES = ["main", "side", "drink", "dessert", "other"];

const EMPTY: ItemForm = {
  name: "",
  description: "",
  price_usd: "",
  category: "main",
  image_url: "",
  stock_quantity: "0",
  is_active: true,
};

export function MenuTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [confirmingHide, setConfirmingHide] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ menu_items: MenuItem[] }>("/api/restaurant/menu", { token });
      setItems(data.menu_items);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  async function hide(item: MenuItem) {
    try {
      await api(`/api/restaurant/menu/${item.id}`, { token, method: "DELETE" });
      setConfirmingHide(null);
      toast(`"${item.name}" is hidden from customers`);
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    }
  }

  if (error && !items) return <ErrorNote message={error} />;
  if (!items) return <Spinner label="Loading menu" />;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setEditing("new")} className={`${BTN.primary} w-full`}>
        + Add menu item
      </button>

      {items.length === 0 ? (
        <Empty icon="menu" title="No menu items yet" text="Add your first dish so customers can order it." />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-white">
                      <span className="truncate">{item.name}</span>
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-medium text-white/60">{item.category}</span>
                      {!item.is_active && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-400">Hidden</span>}
                    </p>
                    {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-white/50">{item.description}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold text-white">{money(item.price_usd)}</p>
                    <p className="text-xs text-white/50">{ssp(item.price_ssp)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                  <span className={`text-sm ${item.stock_quantity === 0 ? "font-medium text-red-400" : "text-white/60"}`}>
                    {item.stock_quantity === 0 ? "Sold out" : `${item.stock_quantity} in stock`}
                  </span>
                  {confirmingHide === item.id ? (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setConfirmingHide(null)} className={BTN.small + " text-white/75 hover:bg-white/[0.07]"}>
                        Keep
                      </button>
                      <button type="button" onClick={() => hide(item)} className={BTN.small + " bg-red-600 text-white hover:bg-red-700"}>
                        Hide item
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setEditing(item)} className={BTN.small + " text-orange-400 hover:bg-orange-500/10"}>
                        Edit
                      </button>
                      {item.is_active && (
                        <button type="button" onClick={() => setConfirmingHide(item.id)} className={BTN.small + " text-red-400 hover:bg-red-500/10"}>
                          Hide
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <MenuItemSheet
          item={editing === "new" ? null : editing}
          token={token}
          toast={toast}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

function MenuItemSheet({
  item,
  token,
  toast,
  onClose,
  onSaved,
}: {
  item: MenuItem | null;
  token: string;
  toast: ToastFn;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ItemForm>(
    item
      ? {
          name: item.name,
          description: item.description ?? "",
          price_usd: String(item.price_usd),
          category: item.category,
          image_url: item.image_url ?? "",
          stock_quantity: String(item.stock_quantity),
          is_active: item.is_active,
        }
      : EMPTY,
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function set<K extends keyof ItemForm>(key: K, value: ItemForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const price = Number(form.price_usd);
    const stock = Number(form.stock_quantity);
    if (!form.name.trim()) return setFormError("Enter a name for the item");
    if (!(price > 0)) return setFormError("Enter a price greater than zero");
    if (!Number.isInteger(stock) || stock < 0) return setFormError("Stock must be a whole number, 0 or more");

    const body = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price_usd: price,
      category: form.category,
      image_url: form.image_url.trim() || undefined,
      stock_quantity: stock,
      is_active: form.is_active,
    };
    setBusy(true);
    setFormError(null);
    try {
      if (item) await api(`/api/restaurant/menu/${item.id}`, { token, method: "PUT", body });
      else await api("/api/restaurant/menu", { token, body });
      toast(item ? "Menu item updated" : "Menu item added");
      onSaved();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title={item ? "Edit menu item" : "Add menu item"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="item-name" className="mb-1.5 block text-sm font-medium text-white/75">Name</label>
          <input id="item-name" value={form.name} onChange={(e) => set("name", e.target.value)} className={INPUT} />
        </div>
        <div>
          <label htmlFor="item-desc" className="mb-1.5 block text-sm font-medium text-white/75">Description</label>
          <textarea id="item-desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="item-price" className="mb-1.5 block text-sm font-medium text-white/75">Price (USD)</label>
            <input id="item-price" inputMode="decimal" value={form.price_usd} onChange={(e) => set("price_usd", e.target.value)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="item-stock" className="mb-1.5 block text-sm font-medium text-white/75">Stock</label>
            <input id="item-stock" inputMode="numeric" value={form.stock_quantity} onChange={(e) => set("stock_quantity", e.target.value)} className={INPUT} />
          </div>
        </div>
        <div>
          <label htmlFor="item-category" className="mb-1.5 block text-sm font-medium text-white/75">Category</label>
          <select id="item-category" value={form.category} onChange={(e) => set("category", e.target.value)} className={INPUT}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="item-image" className="mb-1.5 block text-sm font-medium text-white/75">Image URL (optional)</label>
          <input id="item-image" type="url" value={form.image_url} onChange={(e) => set("image_url", e.target.value)} className={INPUT} />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3">
          <span className="text-sm font-medium text-white/90">Visible to customers</span>
          <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} className="h-5 w-5 accent-orange-600" />
        </label>
        {formError && <ErrorNote message={formError} />}
        <button type="submit" disabled={busy} className={`${BTN.primary} w-full py-3.5`}>
          {busy ? "Saving…" : item ? "Save changes" : "Add item"}
        </button>
      </form>
    </Sheet>
  );
}
