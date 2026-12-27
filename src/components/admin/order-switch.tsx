import Link from "next/link";
import { ORDER_LABELS, ORDER_PARAM, type LeadOrder } from "@/lib/admin/lead-order";

/** The order of a lead list, as links beside each other, so every order is one tap away
 * on a phone too and the one in force can be seen. */
export function OrderSwitch({
  current,
  orders,
  params,
}: {
  current: LeadOrder;
  orders: readonly LeadOrder[];
  /** The page's other query parameters, kept on every link. */
  params: Record<string, string>;
}) {
  const hrefFor = (order: LeadOrder) => {
    const query = new URLSearchParams(params);
    if (order === "work") query.delete(ORDER_PARAM);
    else query.set(ORDER_PARAM, order);
    const text = query.toString();
    return text ? `?${text}` : "?";
  };
  return (
    <nav aria-label="Order" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="text-xs text-muted">Order</span>
      {orders.map((order) => {
        const active = order === current;
        return (
          <Link
            key={order}
            href={hrefFor(order)}
            aria-current={active ? "true" : undefined}
            className={`inline-flex min-h-8 items-center border-b-2 text-xs font-semibold ${
              active ? "border-ink text-text" : "border-transparent text-muted hover:text-text"
            }`}
          >
            {ORDER_LABELS[order]}
          </Link>
        );
      })}
    </nav>
  );
}
