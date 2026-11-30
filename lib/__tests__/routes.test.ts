import { describe, expect, it } from "vitest";
import { routes } from "../routes";

describe("routes", () => {
  it("website paths", () => {
    expect(routes.home()).toBe("/");
    expect(routes.shop()).toBe("/shop/");
    expect(routes.shop("necklace")).toBe("/shop/?c=necklace");
    expect(routes.product("gold-coin")).toBe("/product/gold-coin/");
    expect(routes.custom()).toBe("/custom-order/");
    expect(routes.order("a b")).toBe("/order/?id=a%20b");
    expect(routes.sellGold()).toBe("/sell-gold/");
    expect(routes.sellGold("sell")).toBe("/sell-gold/");
    expect(routes.sellGold("release")).toBe("/sell-gold/?tab=release");
    expect(routes.schemeJoin("monthly")).toBe("/scheme/join/?plan=monthly");
    expect(routes.schemeJoin("digi", 10000)).toBe("/scheme/join/?plan=digi&amount=10000");
  });
  it("app paths", () => {
    expect(routes.app.shop("ring")).toBe("/app/shop/?c=ring");
    expect(routes.app.product("x")).toBe("/app/product/x/");
    expect(routes.app.order("SAJ-10002")).toBe("/app/orders/view/?id=SAJ-10002");
  });
});
