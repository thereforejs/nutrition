import fc from "fast-check";
import { describe, expect, test } from "vite-plus/test";
import { calculateNutrition, type Ingredient } from "../src/index.ts";
import { diagnosticOf } from "./helpers/diagnostic.ts";
import { compare, decimal } from "@thereforejs/decy";

// Shortbread: 2000 g of dough without added water. Fat 10 + 549.4 = 559.4 g; dry matter is fat
// 559.4 + carbohydrate 1036.7 + fibre 40 + protein 106.7 = 1742.8 g, so up to 257.2 g of water can
// leave in the oven. 12 % baking loss leaves 1760 g of biscuits holding all 559.4 g of fat.
const shortbread: Ingredient[] = [
  {
    amount: 1000,
    per100g: { fat: 1, saturates: "0.2", carbohydrate: 70, sugars: 1, protein: 10, fibre: 4 },
  },
  { amount: 670, per100g: { fat: 82, saturates: 52, carbohydrate: 1, sugars: 1, protein: 1 } },
  { amount: 330, per100g: { carbohydrate: 100, sugars: 100 } },
];

describe("weight: the finished product weighs less than its ingredients, water left in the oven", () => {
  test("the nutrients stay, the weight drops: per 100 g of the biscuit, not of the dough", () => {
    const dough = calculateNutrition({ ingredients: shortbread }).per100g;
    const baked = calculateNutrition({ ingredients: shortbread, weight: 1760 }).per100g;
    expect(dough.fat.exact).toBe("27.97");
    expect(baked.fat.exact).toBe("31.784090909091");
    expect(baked.fat.rounded).toBe("32");
  });

  test("per piece shares the same weight", () => {
    const { perPiece } = calculateNutrition({
      ingredients: shortbread,
      weight: 1760,
      pieceWeight: 17.6,
    });
    expect(perPiece?.fat.exact).toBe("5.594");
  });

  test("the sum of the amounts as weight changes nothing", () => {
    expect(calculateNutrition({ ingredients: shortbread, weight: 2000 })).toEqual(
      calculateNutrition({ ingredients: shortbread }),
    );
  });

  test("down to the dry matter: all the water gone", () => {
    expect(
      calculateNutrition({ ingredients: shortbread, weight: "1742.8" }).per100g.protein.exact,
    ).toBe("6.122331879734");
  });

  test.each<[string, unknown, string]>([
    ["0 g", 0, "weight.zero"],
    ["negative", -1, "value.invalid"],
    ["no number", "viel", "value.invalid"],
    ["more than the ingredients", 2000.5, "weight.aboveIngredients"],
    ["less than the dry matter", 1700, "weight.belowDryMatter"],
  ])("%s is refused", (_, weight, code) => {
    expect(
      diagnosticOf(() => calculateNutrition({ ingredients: shortbread, weight: weight as number })),
    ).toMatchObject({ code, path: "weight" });
  });

  test("the refusals name the numbers", () => {
    expect(
      diagnosticOf(() => calculateNutrition({ ingredients: shortbread, weight: 2001 })),
    ).toMatchObject({ params: { weight: "2001", ingredients: "2000" } });
    expect(
      diagnosticOf(() => calculateNutrition({ ingredients: shortbread, weight: 1700 })),
    ).toMatchObject({ params: { weight: "1700", dryMatter: "1742.8" } });
  });

  test.each<[string, Ingredient["per100g"]]>([
    ["organic acids", { organicAcids: 10 }],
    ["sodium", { sodium: 10 }],
    ["sodium given as salt", { salt: 25 }],
  ])("%s stay in the product", (_, per100g) => {
    const ingredients = [{ amount: 100, per100g }];
    expect(() => calculateNutrition({ ingredients, weight: 10 })).not.toThrow();
    expect(diagnosticOf(() => calculateNutrition({ ingredients, weight: 9 }))).toMatchObject({
      code: "weight.belowDryMatter",
      params: { dryMatter: "10" },
    });
  });

  test("a weight equal to the dry matter is not refused by the rounding of each sum", () => {
    const ingredients = [{ amount: "100.000000000001", per100g: { fat: 50, carbohydrate: 50 } }];
    expect(() => calculateNutrition({ ingredients, weight: "100.000000000001" })).not.toThrow();
  });

  test("an unknown value adds no dry matter, like it adds no nutrient", () => {
    const ingredients = [{ amount: 100, per100g: { fat: null, carbohydrate: 50 } }];
    expect(() => calculateNutrition({ ingredients, weight: 50 })).not.toThrow();
  });

  test("alcohol is no dry matter: it leaves the oven like water", () => {
    const ingredients = [{ amount: 100, per100g: { alcohol: 40, carbohydrate: 10 } }];
    expect(() => calculateNutrition({ ingredients, weight: 20 })).not.toThrow();
  });

  test("a lower weight never lowers a value per 100 g", () => {
    fc.assert(
      fc.property(fc.integer({ min: 17_428, max: 20_000 }), (tenths) => {
        const weight = (tenths / 10).toString();
        const baked = calculateNutrition({ ingredients: shortbread, weight }).per100g;
        const dough = calculateNutrition({ ingredients: shortbread }).per100g;
        for (const key of ["fat", "carbohydrate", "protein", "sugars"] as const)
          expect(
            compare(decimal(baked[key].exact), decimal(dough[key].exact)),
          ).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});
