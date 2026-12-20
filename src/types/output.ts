import type { Value } from "./input.ts";
import type { Ingredient } from "./input.ts";
import type { Voluntary } from "./options.ts";
import type { ReportEntry } from "./report.ts";

export interface NutritionInput {
  ingredients: Ingredient[];
  /**
   * Grams of the finished product when it weighs less than its ingredients: water that left in the
   * oven. Its nutrients stay. Default: the sum of the amounts.
   */
  weight?: Value;
  /** Grams of one piece; adds `perPiece` to the result. */
  pieceWeight?: Value;
}

export interface DeclaredValue {
  /** The calculated value, trailing zeros dropped (energy and salt may carry a 13th decimal). */
  exact: string;
  /** By Table 4, with the decimals of its step ("10.0"). */
  rounded: string;
  /** At or below the threshold of Table 4. */
  negligible: boolean;
  /** `rounded` is an upper bound: a negligible amount that is there reads "<0,5 g". */
  atMost: boolean;
  /** Per imported locale, e.g. { "de-DE": "10,0 g" }. */
  text: Record<string, string>;
  /** With the option, for energy and the nutrients of Annex XIII Part B: percent, whole half up. */
  referenceIntake?: { exact: string; rounded: string; text: Record<string, string> };
}

type Mandatory = "fat" | "saturates" | "carbohydrate" | "sugars" | "protein" | "salt" | "sodium";

export type Declaration = { energy: { kJ: DeclaredValue; kcal: DeclaredValue } } & Record<
  Mandatory,
  DeclaredValue
> &
  Partial<Record<Voluntary, DeclaredValue>>;

export interface NutritionResult {
  per100g: Declaration;
  perPiece?: Declaration;
  report: ReportEntry[];
  /** With the option referenceIntake: the statement of Art. 32(5) per imported locale. */
  referenceIntakeStatement?: Record<string, string>;
}
