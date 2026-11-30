import { describe, it, expect } from "vitest";
import { initialState, demoSeed, reduce, load, cartTotals, nextPlanId, type DemoState, type Action } from "../demo-state";
import { priceBreakdown } from "../pricing";
import { digiBalance, planSummary } from "../scheme";

const catalogOrder = (): Extract<Action, { type: "placeOrder" }>["order"] => ({
  kind: "catalog", lines: [{ id: "x", slug: "rope-chain", mode: "buy", qty: 1 }], fulfilment: "pickup", total: 1, advancePaid: 0, payMethod: "upi",
});
const run = (s: DemoState, ...a: Action[]) => a.reduce(reduce, s);

describe("load", () => {
  it("falls back to initialState", () => {
    expect(load(null)).toEqual(initialState);
    expect(load("{bad")).toEqual(initialState);
    expect(load('{"version":0}')).toEqual(initialState);
  });
  it("falls back on malformed nested data", () => {
    const base = JSON.parse(JSON.stringify(initialState));
    for (const bad of [
      { plans: [{ id: "P", monthly: 1, startedOn: "x", payments: [{ date: 1 }] }] },
      { plans: [null] },
      { digi: { txns: [{ date: "d" }] } },
      { cart: [{ id: "a", slug: "rope-chain", mode: "buy", qty: "2" }] },
    ]) expect(load(JSON.stringify({ ...base, ...bad }))).toEqual(initialState);
  });
  it("round-trips a valid state", () => {
    const s = run(initialState, { type: "signInDemo" });
    expect(load(JSON.stringify(s))).toEqual(s);
  });
});

describe("reduce", () => {
  it("signInDemo keeps cart/orders/nextId and never duplicates seed records", () => {
    let s = run(initialState, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 1 } }, { type: "signInDemo" });
    expect(s.cart).toHaveLength(1);
    expect(s.plans[0].id).toBe("PLN-0001");
    expect(digiBalance(s.digi)).toBe(2.35);
    expect(s.orders.map((o) => o.id)).toEqual(["SAJ-09871"]);
    s = run(s, { type: "placeOrder", order: catalogOrder() }, { type: "signInDemo" });
    expect(s.plans).toHaveLength(1);
    expect(digiBalance(s.digi)).toBe(2.35);
    expect(s.orders.map((o) => o.id)).toEqual(["SAJ-09871", "SAJ-10001"]);
    expect(s.nextId).toBe(10002);
  });
  it("setQty/addToCart reject non-positive-integer qty", () => {
    const s = run(initialState, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 2 } });
    for (const bad of [NaN, 1.5, -1]) {
      expect(reduce(s, { type: "setQty", id: s.cart[0].id, qty: bad })).toBe(s);
      expect(reduce(s, { type: "addToCart", line: { slug: "box-chain", mode: "buy", qty: bad } })).toBe(s);
    }
    expect(reduce(s, { type: "addToCart", line: { slug: "box-chain", mode: "buy", qty: 0 } })).toBe(s);
  });
  it("signInDemo loads the seed", () => {
    const s = reduce(initialState, { type: "signInDemo" });
    expect(s.user).not.toBeNull();
    expect(s.plans).toHaveLength(1);
    expect(s.plans[0].monthly).toBe(5000);
    expect(s.plans[0].payments).toHaveLength(7);
    expect(digiBalance(s.digi)).toBe(2.35);
    expect(s.orders).toHaveLength(1);
    expect(s.orders[0]).toMatchObject({ id: "SAJ-09871", kind: "custom", status: "making" });
    expect(s.nextId).toBe(10001);
    expect(demoSeed.user).not.toBeNull();
  });
  it("signOut clears user; reset restores initial", () => {
    const s = run(initialState, { type: "signInDemo" }, { type: "signOut" });
    expect(s.user).toBeNull();
    expect(run(s, { type: "reset" })).toEqual(initialState);
  });
  it("cart add merges, setQty and removeLine work", () => {
    let s = run(initialState, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 1 } }, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 2 } });
    expect(s.cart).toHaveLength(1);
    expect(s.cart[0].qty).toBe(3);
    s = reduce(s, { type: "setQty", id: s.cart[0].id, qty: 1 });
    expect(s.cart[0].qty).toBe(1);
    s = reduce(s, { type: "removeLine", id: s.cart[0].id });
    expect(s.cart).toEqual([]);
  });
  it("rejects prebook of a non-prebookable product", () => {
    const s = reduce(initialState, { type: "addToCart", line: { slug: "lakshmi-gold-coin-4g", mode: "prebook", qty: 1 } });
    expect(s.cart).toEqual([]);
  });
  it("placeOrder issues sequential ids, clears cart, status booked", () => {
    let s = run(initialState, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 1 } }, { type: "placeOrder", order: catalogOrder() });
    expect(s.orders.at(-1)).toMatchObject({ id: "SAJ-10001", status: "booked" });
    expect(s.cart).toEqual([]);
    s = reduce(s, { type: "placeOrder", order: catalogOrder() });
    expect(s.orders.at(-1)?.id).toBe("SAJ-10002");
  });
  it("seed does not consume nextId", () => {
    const s = run(initialState, { type: "signInDemo" }, { type: "placeOrder", order: catalogOrder() });
    expect(s.orders.at(-1)?.id).toBe("SAJ-10001");
  });
  it("custom order keeps the cart", () => {
    const s = run(initialState, { type: "addToCart", line: { slug: "rope-chain", mode: "buy", qty: 1 } },
      { type: "placeOrder", order: { ...catalogOrder(), kind: "custom", lines: [], custom: { type: "temple", purity: "22K", approxWeightG: 30 } } });
    expect(s.cart).toHaveLength(1);
  });
  it("joinPlan validates and creates a plan", () => {
    expect(reduce(initialState, { type: "joinPlan", monthly: 1250 })).toBe(initialState);
    const s = reduce(initialState, { type: "joinPlan", monthly: 2000, now: "2026-11-26" });
    expect(s.plans[0]).toMatchObject({ monthly: 2000, startedOn: "2026-11-26", payments: [] });
  });
  it("payInstalment appends one payment; no-op when complete", () => {
    let s = run(initialState, { type: "signInDemo" });
    const id = s.plans[0].id;
    s = reduce(s, { type: "payInstalment", planId: id });
    expect(s.plans[0].payments).toHaveLength(8);
    expect(s.plans[0].payments[7]).toEqual({ date: "2026-12-05", amount: 5000 });
    for (let i = 0; i < 10; i++) s = reduce(s, { type: "payInstalment", planId: id });
    expect(s.plans[0].payments).toHaveLength(11);
    expect(planSummary(s.plans[0]).complete).toBe(true);
    expect(reduce(s, { type: "payInstalment", planId: id })).toBe(s);
  });
  it("buyDigi rejects < 100 and adds a txn otherwise", () => {
    const s = reduce(initialState, { type: "buyDigi", rupees: 50 });
    expect(s).toBe(initialState);
    const t = reduce(initialState, { type: "buyDigi", rupees: 1000 });
    expect(t.digi.txns).toHaveLength(1);
    expect(t.digi.txns[0]).toMatchObject({ rupees: 1000, grams: 0.0794 });
  });
  it("approveDesign moves a booked custom order to design_approved", () => {
    const custom = { ...catalogOrder(), kind: "custom" as const, lines: [], custom: { type: "temple" as const, purity: "22K" as const, approxWeightG: 30 } };
    const s = run(initialState, { type: "placeOrder", order: custom });
    const t = reduce(s, { type: "approveDesign", id: "SAJ-10001" });
    expect(t.orders[0].status).toBe("design_approved");
    expect(reduce(t, { type: "approveDesign", id: "SAJ-10001" })).toBe(t);
  });
  it("approveDesign is a no-op for catalog orders, other statuses and unknown ids", () => {
    const s = run(initialState, { type: "placeOrder", order: catalogOrder() });
    expect(reduce(s, { type: "approveDesign", id: "SAJ-10001" })).toBe(s);
    expect(reduce(s, { type: "approveDesign", id: "nope" })).toBe(s);
    const seeded = run(initialState, { type: "signInDemo" });
    expect(seeded.orders[0].status).toBe("making");
    expect(reduce(seeded, { type: "approveDesign", id: "SAJ-09871" })).toBe(seeded);
  });
  it("reset clears an approved design", () => {
    const custom = { ...catalogOrder(), kind: "custom" as const, lines: [], custom: { type: "ring" as const, purity: "18K" as const, approxWeightG: 5 } };
    const s = run(initialState, { type: "placeOrder", order: custom }, { type: "approveDesign", id: "SAJ-10001" }, { type: "reset" });
    expect(s).toEqual(initialState);
  });
  it("signIn and setNominee store the nominee on the user", () => {
    const nominee = { name: "Ravi", relation: "Spouse" };
    const s = reduce(initialState, { type: "signIn", name: "A", phone: "1", nominee });
    expect(s.user?.nominee).toEqual(nominee);
    expect(reduce(initialState, { type: "setNominee", nominee })).toBe(initialState);
    const t = run(initialState, { type: "signInDemo" }, { type: "setNominee", nominee });
    expect(t.user).toMatchObject({ name: "Priya Raman", nominee });
    expect(load(JSON.stringify(t))).toEqual(t);
  });
  it("a guest's first plan never hides the seed plan", () => {
    const s = run(initialState, { type: "joinPlan", monthly: 2000 }, { type: "signInDemo" });
    expect(s.plans.map((p) => p.id)).toEqual(["PLN-1", "PLN-0001"]);
    const t = reduce(s, { type: "joinPlan", monthly: 3000 });
    expect(new Set(t.plans.map((p) => p.id)).size).toBe(3);
    expect(t.plans.at(-1)!.id).toBe(nextPlanId(s));
  });
  it("placeOrder keeps a delivery address", () => {
    const address = { line: "12 Main Road", city: "Erode", pin: "638001" };
    const s = reduce(initialState, { type: "placeOrder", order: { ...catalogOrder(), fulfilment: "delivery", address } });
    expect(s.orders[0].address).toEqual(address);
    expect(load(JSON.stringify(s))).toEqual(s);
  });
  it("the seed custom order is priced as a pre-book", () => {
    const b = priceBreakdown({ purity: "22K", weightG: 42, category: "temple" }, "prebook");
    expect(demoSeed.orders[0]).toMatchObject({ total: b.total, advancePaid: b.advance });
  });
  it("book adds an appointment", () => {
    const s = reduce(initialState, { type: "book", appt: { kind: "sell", name: "A", phone: "1", date: "2026-12-01" } });
    expect(s.appointments).toHaveLength(1);
    expect(s.appointments[0].id).toBeTruthy();
  });
});

describe("cartTotals", () => {
  it("buy pays in full, prebook pays advance", () => {
    expect(cartTotals([
      { id: "a", slug: "rope-chain", mode: "buy", qty: 1 },
      { id: "b", slug: "rope-chain", mode: "prebook", qty: 1 },
    ])).toEqual({ total: 234737, advance: 11330, payNow: 132767 });
  });
});
