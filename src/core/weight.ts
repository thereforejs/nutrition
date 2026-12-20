import { compare, type Decimal, isZero, sum, toDecimalString } from "@thereforejs/decy";
import { fail } from "../diagnostics/fail.ts";
import type { NutrientKey, Value } from "../types/index.ts";
import type { Totals } from "./sum.ts";
import { toDecimal } from "./value.ts";

// What stays in the oven. Polyols and erythritol are inside carbohydrate, salatrims inside fat;
// alcohol leaves like water. Unknown values count as 0, as they do in the sums.
export const DRY_MATTER = [
  "fat",
  "carbohydrate",
  "fibre",
  "protein",
  "organicAcids",
  "sodium",
] as const;

/**
 * The product weighs less than its ingredients when water left it (EuroFIR recipe guideline:
 * a weight change is water). Its nutrients stay, so only the weight the shares divide by changes.
 */
export function withWeight<K extends NutrientKey>(
  totals: Totals<K>,
  input: Value | undefined,
): Totals<K> {
  if (input === undefined) return totals;
  const weight = toDecimal(input, "weight");
  if (isZero(weight)) fail("weight.zero", "weight");
  const params = { weight: plain(weight) };
  if (compare(weight, totals.weight) > 0)
    fail("weight.aboveIngredients", "weight", {
      ...params,
      ingredients: plain(totals.weight),
    });
  const nutrients: Partial<Record<NutrientKey, (typeof totals.nutrients)[K]>> = totals.nutrients;
  const dryMatter = sum(
    DRY_MATTER.map((key) => nutrients[key]).filter((value) => value !== undefined),
  );
  if (compare(weight, dryMatter) < 0)
    fail("weight.belowDryMatter", "weight", { ...params, dryMatter: plain(dryMatter) });
  return { ...totals, weight };
}

const plain = (value: Decimal) =>
  toDecimalString(value)
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
