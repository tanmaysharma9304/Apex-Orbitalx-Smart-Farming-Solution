import { Fragment, useContext, useRef } from "react";
import { readSaved, useFarmerStorage } from "../hooks/useFarmerStorage";
import { FARM_FIELDS_KEY, OWN_KEYS, freeId, parseFields, startAnswers, storageKey } from "../lib/farmFields";
import { OBSERVATIONS_KEY, listOf } from "../lib/fields";
import { deletePhoto } from "../lib/photoStore";
import { useAuth } from "./AuthContext";
import { FieldsContext } from "./activeField";

// The farmer's fields and the one being looked at. Switching mounts the pages
// again, so every page reads the data of the chosen field.
export function FieldsProvider({ children }) {
  const { farmer } = useAuth();
  const [saved, setSaved] = useFarmerStorage(FARM_FIELDS_KEY, null);
  const [ground, setGround] = useFarmerStorage(OBSERVATIONS_KEY, null);
  const barFocusRef = useRef(false); // keep keyboard focus on the switcher
  const { list, active } = parseFields(saved);
  const keyFor = (name, id) => storageKey(farmer.farmer_id, name, id);

  const value = {
    fields: list,
    active,
    barFocusRef,
    select: (id) => {
      barFocusRef.current = true;
      setSaved({ active: id, list });
    },
    rename: (name) => setSaved({ active, list: list.map((f) => (f.id === active ? { ...f, name: name.trim() } : f)) }),
    add: () => {
      const id = freeId(list);
      if (!id) return;
      const answers = startAnswers(readSaved(keyFor("farm", active)));
      try {
        if (answers) localStorage.setItem(keyFor("farm", id), JSON.stringify(answers));
      } catch {
        // Storage full or blocked: the new field starts empty.
      }
      setSaved({ active: id, list: [...list, { id, name: "" }] });
    },
    // The field's answers, records, notes and photos go with it.
    remove: (id) => {
      const rest = list.filter((f) => f.id !== id);
      if (!rest.length) return;
      const notes = listOf(ground);
      const photos = [...listOf(readSaved(keyFor("farmPhotos", id))), ...notes.filter((n) => n.fieldId === id && n.photo)];
      photos.forEach((p) => deletePhoto(farmer.farmer_id, p.id).catch(() => {}));
      const keep = notes.filter((n) => n.fieldId !== id);
      if (keep.length !== notes.length) setGround(keep.length ? keep : null);
      OWN_KEYS.forEach((name) => localStorage.removeItem(keyFor(name, id)));
      setSaved({ active: active === id ? rest[0].id : active, list: rest });
    },
  };
  return <FieldsContext.Provider value={value}><Fragment key={active}>{children}</Fragment></FieldsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFields() {
  const context = useContext(FieldsContext);
  if (!context) throw new Error("useFields must be used inside <FieldsProvider>");
  return context;
}
