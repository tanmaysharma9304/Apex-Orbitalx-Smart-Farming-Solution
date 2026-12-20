import { parseSoil } from "../lib/soil";
import { useFarmerStorage } from "./useFarmerStorage";

// The pH from the farmer's own soil test, or null.
export function useSoilPh() {
  const [saved] = useFarmerStorage("soil", null);
  return parseSoil(saved).values.ph ?? null;
}
