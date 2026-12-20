import { createContext, useContext } from "react";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { FARM_KEY, parseFarm, toResources } from "../lib/farm";
import { RESOURCES_KEY } from "../lib/farmResources";

// The farm the farmer described in "My Farm", shared by all pages.
// farm is null until every answer is there; draft is whatever was saved, so a
// farm saved before a question was added keeps its other answers. Saved only in this browser.
const FarmContext = createContext(null);

export function FarmProvider({ children }) {
  const [saved, setSaved] = useFarmerStorage(FARM_KEY, null);
  const [resources, setResources] = useFarmerStorage(RESOURCES_KEY, null);
  const saveFarm = (farm) => {
    setSaved(farm);
    setResources(toResources(farm, resources));
  };
  return <FarmContext.Provider value={{ farm: parseFarm(saved).farm, draft: saved, saveFarm }}>{children}</FarmContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFarm() {
  const context = useContext(FarmContext);
  if (!context) throw new Error("useFarm must be used inside <FarmProvider>");
  return context;
}
