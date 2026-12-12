"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, money, ssp } from "@/lib/client";
import type { ToastFn } from "@/components/app/Toast";
import { BTN, Card, Empty, ErrorNote, INPUT, SearchInput, Segments, Sheet, Spinner, errorText } from "@/components/app/ui";
import { Icon } from "@/components/ui/Icon";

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

type Filter = "all" | "visible" | "hidden" | "soldout";

export function MenuTab({ token, toast }: { token: string; toast: ToastFn }) {
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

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

  /** Save one field change without opening the editor. */
  async function quickUpdate(item: MenuItem, patch: Partial<Pick<MenuItem, "stock_quantity" | "is_active">>, message: string) {
    setBusy(item.id);
    try {
      await api(`/api/restaurant/menu/${item.id}`, {
        token,
        method: "PUT",
        body: {
          name: item.name,
          description: item.description ?? undefined,
          price_usd: item.price_usd,
          category: item.category,
          image_url: item.image_url ?? undefined,
          stock_quantity: item.stock_quantity,
          is_active: item.is_active,
          ...patch,
        },
      });
      toast(message);
      await load();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(null);
    }
  }

  if (error && !items) return <ErrorNote message={error} />;
  if (!items) return <Spinner label="Loading menu" />;

  const term = search.trim().toLowerCase();
  const matches = (item: MenuItem) =>
    filter === "all" ||
    (filter === "visible" && item.is_active) ||
    (filter === "hidden" && !item.is_active) ||
    (filter === "soldout" && item.is_active && item.stock_quantity === 0);
  const shown = items.filter((item) => matches(item) && (!term || item.name.toLowerCase().includes(term)));
  const soldOut = items.filter((i) => i.is_active && i.stock_quantity === 0).length;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setEditing("new")} className={`${BTN.primary} w-full`}>
        <Icon name="plus" className="h-4 w-4" />
        Add menu item
      </button>

      {items.length === 0 ? (
        <Empty icon="menu" title="No menu items yet" text="Add your first dish so customers can order it." />
      ) : (
        <>
          <SearchInput value={search} onChange={setSearch} placeholder="Search your menu" />
          <Segments
            label="Filter menu"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "All", count: items.length },
              { id: "visible", label: "On menu", count: items.filter((i) => i.is_active).length },
              { id: "soldout", label: "Sold out", count: soldOut },
              { id: "hidden", label: "Hidden", count: items.filter((i) => !i.is_active).length },
            ]}
          />
          {shown.length === 0 && <Empty icon="menu" title="No matching items" text="Try another search or filter." />}
          <ul className="space-y-3">
            {shown.map((item) => {
              const working = busy === item.id;
              return (
                <li key={item.id}>
                  <Card className={`space-y-3 ${item.is_active ? "" : "opacity-70"}`}>
                    <div className="flex items-start gap-3">
                      {item.image_url && (
                        // Restaurant-supplied URLs from any host, so next/image's allowlist does not apply.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image_url}
                          alt=""
                          loading="lazy"
                          className="h-14 w-14 shrink-0 rounded-xl bg-white/5 object-cover"
                          onError={(e) => (e.currentTarget.style.display = "none")}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-white">
                          <span className="truncate">{item.name}</span>
                          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-medium capitalize text-white/60">{item.category}</span>
                          {!item.is_active && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-400">Hidden</span>}
                        </p>
                        {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-white/50">{item.description}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-bold text-white">{money(item.price_usd)}</p>
                        <p className="text-xs text-white/50">{ssp(item.price_ssp)}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                      <span className={`text-sm ${item.stock_quantity === 0 ? "font-medium text-red-400" : "text-white/60"}`}>
                        {item.stock_quantity === 0 ? "Sold out" : `${item.stock_quantity} in stock`}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.is_active &&
                          (item.stock_quantity === 0 ? (
                            <button
                              type="button"
                              disabled={working}
                              onClick={() => quickUpdate(item, { stock_quantity: 10 }, `"${item.name}" restocked with 10`)}
                              className={BTN.small + " text-green-400 hover:bg-green-500/10"}
                            >
                              Restock 10
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={working}
                                onClick={() => quickUpdate(item, { stock_quantity: item.stock_quantity + 10 }, `Added 10 "${item.name}"`)}
                                className={BTN.small + " text-white/75 hover:bg-white/10"}
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                disabled={working}
                                onClick={() => quickUpdate(item, { stock_quantity: 0 }, `"${item.name}" marked sold out`)}
                                className={BTN.small + " text-amber-300 hover:bg-amber-500/10"}
                              >
                                Sold out
                              </button>
                            </>
                          ))}
                        <button
                          type="button"
                          disabled={working}
                          onClick={() =>
                            quickUpdate(
                              item,
                              { is_active: !item.is_active },
                              item.is_active ? `"${item.name}" hidden from customers` : `"${item.name}" is back on the menu`,
                            )
                          }
                          className={BTN.small + (item.is_active ? " text-red-400 hover:bg-red-500/10" : " text-green-400 hover:bg-green-500/10")}
                        >
                          {item.is_active ? "Hide" : "Show"}
                        </button>
                        <button type="button" onClick={() => setEditing(item)} className={BTN.small + " text-orange-400 hover:bg-orange-500/10"}>
                          Edit
                        </button>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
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
