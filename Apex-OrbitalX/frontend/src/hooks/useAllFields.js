import { useAuth } from "../context/AuthContext";
import { useFields } from "../context/FieldsContext";
import { JOURNEY_CROPS } from "../config/lifecycle";
import { useLanguage } from "../i18n/LanguageContext";
import { parseFarm } from "../lib/farm";
import { fieldName, storageKey } from "../lib/farmFields";
import { FIELDS_KEY, listOf } from "../lib/fields";
import { readSaved, useFarmerStorage } from "./useFarmerStorage";

// Every field in one list, for pages that show all of them: the fields of
// My Farm, then fields saved on the old "My Fields" form (old: true).
// saved(name) reads what is stored for that field, for example its notes.
export function useAllFields() {
  const { t } = useLanguage();
  const { farmer } = useAuth();
  const { fields } = useFields();
  const [old, setOld] = useFarmerStorage(FIELDS_KEY, null);
  const mine = fields.map((f) => {
    const saved = (name) => readSaved(storageKey(farmer.farmer_id, name, f.id));
    const { farm } = parseFarm(saved("farm"));
    const crop = saved("journey")?.crop;
    return {
      id: f.id, name: fieldName(f, t), saved,
      ...(JOURNEY_CROPS.includes(crop) && { crop }),
      ...(farm && { area: farm.acres, areaUnit: "acres", place: farm.place }),
    };
  });
  const first = (name) => readSaved(storageKey(farmer.farmer_id, name));
  return {
    fields: [...mine, ...listOf(old).map((f) => ({ ...f, old: true, saved: first }))],
    removeOld: (id) => {
      const rest = listOf(old).filter((f) => f.id !== id);
      setOld(rest.length ? rest : null);
    },
  };
}
