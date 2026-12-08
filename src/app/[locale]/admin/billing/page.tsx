import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ActionForm, Field } from "@/components/admin/action-form";
import { fieldClass } from "@/components/admin/styles";
import { AdminLoading, AdminShell, StatusBadge, tableClass } from "@/components/admin/admin-shell";
import { LocalTime } from "@/components/admin/local-time";
import { getRegionConfig } from "@/config/region";
import { formatMoneyInput } from "@/core/admin/input";
import { intervals, listPlanPrices } from "@/core/billing/billing";
import { listRedeemCodes } from "@/core/billing/redeem";
import { formatMoney } from "@/core/money/format";
import type { Coupon } from "@/core/providers/payment";
import { db } from "@/db/client";
import { requireAdmin } from "@/server/admin";
import * as actions from "@/server/admin-billing-actions";
import { stripeConfigured, stripePayments } from "@/server/payments/stripe";

const region = getRegionConfig();
const defaultCurrency = region.markets.find((m) => m.id === region.defaultMarket)!.currency;

export default function AdminBillingPage(props: PageProps<"/[locale]/admin/billing">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"Admin">>>;

async function Content({ params }: PageProps<"/[locale]/admin/billing">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const [t, prices, codes] = await Promise.all([getTranslations("Admin"), listPlanPrices(db), listRedeemCodes(db)]);
  const priceOf = (market: string, interval: string) => prices.find((p) => p.market === market && p.interval === interval);

  return (
    <AdminShell section="billing">
      <h1 className="mb-8 text-2xl font-bold tracking-tight">{t("billing.title")}</h1>

      <section className="mb-12">
        <h2 className="text-lg font-semibold">{t("billing.prices")}</h2>
        <p className="text-mute mb-4 text-sm">{t("billing.pricesHint", { market: region.defaultMarket })}</p>
        <ActionForm action={actions.savePlanPricesAction} className="grid max-w-xl gap-4">
          <table className={tableClass}>
            <thead>
              <tr>
                <th>{t("billing.market")}</th>
                <th>{t("billing.monthly")}</th>
                <th>{t("billing.yearly")}</th>
              </tr>
            </thead>
            <tbody>
              {region.markets.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">
                    {m.id} <span className="text-mute text-xs">{m.currency}</span>
                  </td>
                  {intervals.map((interval) => {
                    const price = priceOf(m.id, interval);
                    return (
                      <td key={interval}>
                        <input
                          name={`price.${m.id}.${interval}`}
                          inputMode="decimal"
                          aria-label={`${m.id} ${t(interval === "year" ? "billing.yearly" : "billing.monthly")}`}
                          defaultValue={price ? formatMoneyInput(price.amountMinor, m.currency) : ""}
                          placeholder={m.id === region.defaultMarket ? undefined : t("billing.useDefault")}
                          className={fieldClass}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ActionForm>
      </section>

      <section className="mb-12">
        <h2 className="text-lg font-semibold">{t("billing.coupons")}</h2>
        <p className="text-mute mb-4 text-sm">{t("billing.couponsHint")}</p>
        {stripeConfigured() ? (
          <>
            <CouponForm t={t} />
            <Suspense fallback={<p className="text-mute mt-6 text-sm">{t("loading")}</p>}>
              <CouponList t={t} locale={locale} />
            </Suspense>
          </>
        ) : (
          <p className="border-line rounded-lg border p-4 text-sm">{t("billing.stripeMissing")}</p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">{t("billing.codes")}</h2>
        <p className="text-mute mb-4 text-sm">{t("billing.codesHint")}</p>
        <ActionForm action={actions.createRedeemCodesAction} reset submitLabel={t("billing.createCodes")} className="mb-6 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("billing.code")} hint={t("billing.codeHint")}>
              <input name="code" autoComplete="off" placeholder={t("form.optional")} className={`${fieldClass} font-mono uppercase`} />
            </Field>
            <Field label={t("billing.quantity")} hint={t("billing.quantityHint")}>
              <input name="quantity" inputMode="numeric" defaultValue="1" className={fieldClass} />
            </Field>
            <Field label={t("billing.months")} hint={t("billing.monthsHint")}>
              <input name="months" inputMode="numeric" defaultValue="1" className={fieldClass} />
            </Field>
            <label className="flex items-center gap-2 self-center text-sm font-medium">
              <input name="permanent" type="checkbox" className="size-4" />
              {t("billing.permanent")}
            </label>
            <Field label={t("billing.maxRedemptions")} hint={t("billing.maxRedemptionsHint")}>
              <input name="maxRedemptions" inputMode="numeric" defaultValue="1" className={fieldClass} />
            </Field>
            <Field label={t("billing.expiresAt")}>
              <input name="expiresAt" type="date" className={fieldClass} />
            </Field>
            <Field label={t("billing.note")}>
              <input name="note" placeholder={t("form.optional")} className={fieldClass} />
            </Field>
          </div>
        </ActionForm>
        {codes.length === 0 ? (
          <p className="text-mute text-sm">{t("billing.noCodes")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th>{t("billing.code")}</th>
                  <th>{t("billing.months")}</th>
                  <th>{t("billing.used")}</th>
                  <th>{t("billing.expiresAt")}</th>
                  <th>{t("billing.note")}</th>
                  <th>{t("billing.created")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id} className={c.active ? undefined : "opacity-50"}>
                    <td className="font-mono font-medium select-all">{c.code}</td>
                    <td>{c.months ?? t("billing.forever")}</td>
                    <td className="tabular-nums">
                      {c.redemptionCount} / {c.maxRedemptions}
                    </td>
                    <td className="text-mute whitespace-nowrap">{c.expiresAt ? <LocalTime value={c.expiresAt} dateOnly /> : "—"}</td>
                    <td className="text-mute">{c.note}</td>
                    <td className="text-mute whitespace-nowrap">
                      <LocalTime value={c.createdAt} dateOnly />
                    </td>
                    <td className="text-right">
                      <form action={actions.setRedeemCodeActiveAction.bind(null, c.id, !c.active)}>
                        <button type="submit" className="text-accent text-xs font-medium hover:underline">
                          {c.active ? t("billing.disable") : t("billing.enable")}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}

function CouponForm({ t }: { t: T }) {
  return (
    <ActionForm action={actions.createCouponAction} reset submitLabel={t("billing.createCoupon")} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("billing.code")} hint={t("billing.couponCodeHint")}>
          <input name="code" required autoComplete="off" className={`${fieldClass} font-mono uppercase`} />
        </Field>
        <Field label={t("billing.discount")}>
          <select name="kind" className={fieldClass} defaultValue="percent">
            <option value="percent">{t("billing.percentOff")}</option>
            <option value="amount">{t("billing.amountOff", { currency: defaultCurrency })}</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="%">
            <input name="percent" inputMode="decimal" placeholder="20" className={fieldClass} />
          </Field>
          <Field label={defaultCurrency}>
            <input name="amount" inputMode="decimal" placeholder="5" className={fieldClass} />
          </Field>
        </div>
        <Field label={t("billing.duration")}>
          <select name="duration" className={fieldClass} defaultValue="once">
            <option value="once">{t("billing.durationOnce")}</option>
            <option value="repeating">{t("billing.durationRepeating")}</option>
            <option value="forever">{t("billing.durationForever")}</option>
          </select>
        </Field>
        <Field label={t("billing.durationInMonths")} hint={t("billing.durationInMonthsHint")}>
          <input name="durationInMonths" inputMode="numeric" className={fieldClass} />
        </Field>
        <Field label={t("billing.maxRedemptions")} hint={t("billing.unlimited")}>
          <input name="maxRedemptions" inputMode="numeric" placeholder={t("form.optional")} className={fieldClass} />
        </Field>
        <Field label={t("billing.expiresAt")}>
          <input name="expiresAt" type="date" className={fieldClass} />
        </Field>
      </div>
    </ActionForm>
  );
}

async function CouponList({ t, locale }: { t: T; locale: string }) {
  let coupons: Coupon[];
  try {
    coupons = await stripePayments.listCoupons();
  } catch (e) {
    console.error("Coupons could not be loaded", e);
    return <p className="mt-6 text-sm text-red-600 dark:text-red-400">{t("billing.couponsUnavailable")}</p>;
  }
  if (!coupons.length) return <p className="text-mute mt-6 text-sm">{t("billing.noCoupons")}</p>;
  const describe = (c: Coupon) => {
    const off = c.percentOff !== null ? `${c.percentOff}%` : c.amountOffMinor !== null && c.currency ? formatMoney(c.amountOffMinor, c.currency, locale) : "";
    const span =
      c.duration === "once"
        ? t("billing.durationOnce")
        : c.duration === "forever"
          ? t("billing.durationForever")
          : t("billing.forMonths", { count: c.durationInMonths ?? 0 });
    return t("billing.couponSummary", { off, span });
  };
  return (
    <div className="mt-6 overflow-x-auto">
      <table className={tableClass}>
        <thead>
          <tr>
            <th>{t("billing.code")}</th>
            <th>{t("billing.discount")}</th>
            <th>{t("billing.used")}</th>
            <th>{t("billing.expiresAt")}</th>
            <th>{t("billing.state")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {coupons.map((c) => (
            <tr key={c.id}>
              <td className="font-mono font-medium">{c.code}</td>
              <td>{describe(c)}</td>
              <td className="tabular-nums">
                {c.timesRedeemed}
                {c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}
              </td>
              <td className="text-mute whitespace-nowrap">{c.expiresAt ? <LocalTime value={c.expiresAt} dateOnly /> : "—"}</td>
              <td>
                <StatusBadge status={c.active ? "active" : "inactive"} label={c.active ? t("billing.active") : t("billing.inactive")} />
              </td>
              <td className="text-right">
                {c.active ? (
                  <form action={actions.deactivateCouponAction.bind(null, c.id)}>
                    <button type="submit" className="text-accent text-xs font-medium hover:underline">
                      {t("billing.disable")}
                    </button>
                  </form>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
