import { useFarmerStorage } from "./useFarmerStorage";
import { SOWING_KEY, sowingDateOf } from "../lib/sowing";

// The sowing date of one crop, shared with Sow & Plant and Crop Growth.
export function useSowing(crop) {
  const [growth, setGrowth] = useFarmerStorage("growth", null);
  const [sowing, setSowing] = useFarmerStorage(SOWING_KEY, null);
  return {
    date: crop ? sowingDateOf(crop, growth, sowing) : null,
    saveDate: (date) => {
      setSowing({ ...sowing, [crop]: { ...sowing?.[crop], date } });
      setGrowth({ crop, date });
    },
  };
}
