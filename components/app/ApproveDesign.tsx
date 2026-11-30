"use client";
import { useState } from "react";
import { CATEGORIES } from "@/lib/catalog";
import type { Order } from "@/lib/demo-state";
import { useDemo } from "@/lib/use-demo";
import { useL10n, useT } from "@/lib/i18n";
import { app } from "@/lib/i18n/dict/app";
import { common } from "@/lib/i18n/dict/common";
import { Button } from "@/components/ui/Button";
import { ContactSheet } from "@/components/ui/ContactSheet";
import { Icon } from "@/components/ui/Icon";
import { DesignSketch } from "./DesignSketch";

/**
 * `<ApproveDesign order />`: the design-approval step of a custom order (status booked or design_approved).
 * Shows the designer's line sketch. "Approve design" dispatches approveDesign on the shared demo state, so the order
 * moves to design_approved here and on the website's order page. "Ask for changes" opens ContactSheet.
 */
export function ApproveDesign({ order }: { order: Order }) {
  const t = useT(app);
  const tc = useT(common);
  const l = useL10n();
  const { dispatch } = useDemo();
  const [contact, setContact] = useState(false);
  const spec = order.custom!;
  const approved = order.status === "design_approved";
  const type = l(CATEGORIES.find((c) => c.id === spec.type)!).toLowerCase();
  const purity = spec.purity === "22K" ? tc("purity916") : spec.purity === "silver" ? tc("rateSilver") : spec.purity;

  return (
    <section aria-labelledby="approve-title" className="overflow-hidden rounded-[12px] border border-[#ECE6DF] bg-white" data-testid="approve-card">
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-3.5">
        <h2 id="approve-title" className="text-[16px] font-semibold leading-tight text-ink">
          {approved ? t("apApprovedTitle") : t("apTitle")}
        </h2>
        {approved && <Icon name="check" size={20} className="shrink-0 text-emerald" />}
      </div>
      <figure className="border-y border-[#ECE6DF] bg-[#FAF8F5] px-2 py-2">
        <DesignSketch kind={spec.type} notes={[purity, t("apWeight", { g: spec.approxWeightG })]} className="block h-auto w-full" />
        <figcaption className="sr-only">{t("apSketchAlt", { type })}</figcaption>
      </figure>
      <div className="px-4 py-4">
        {spec.notes && <p className="text-[14.5px] leading-snug text-ink">&ldquo;{spec.notes}&rdquo;</p>}
        {approved ? (
          <div role="status" className={spec.notes ? "mt-3" : ""}>
            <p className="text-[15px] leading-snug text-emerald">{t("apDone")}</p>
          </div>
        ) : (
          <>
            <p className={`text-[14.5px] leading-snug text-[#6B5E57] ${spec.notes ? "mt-2" : ""}`}>{t("apBody")}</p>
            <div className="mt-4 grid gap-2.5">
              <Button variant="maroon" size="lg" full onClick={() => dispatch({ type: "approveDesign", id: order.id })}>{t("apApprove")}</Button>
              <Button variant="ghost" full onClick={() => setContact(true)} aria-haspopup="dialog">{t("apChanges")}</Button>
            </div>
          </>
        )}
      </div>
      <ContactSheet open={contact} onClose={() => setContact(false)} />
    </section>
  );
}
