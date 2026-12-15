import { createContext, useContext } from "react";
import { JOURNEY_CROPS, findStage } from "../config/lifecycle";
import { useFarmerStorage } from "../hooks/useFarmerStorage";

// The crop and stage the farmer chose, shared by the menu, Home and all stages.
// Saved only in this browser. The farmer sets the stage; the app never moves it.
const JourneyContext = createContext(null);

export function JourneyProvider({ children }) {
  const [saved, setSaved] = useFarmerStorage("journey", null);
  const crop = JOURNEY_CROPS.includes(saved?.crop) ? saved.crop : null;
  const stage = findStage(saved?.stage);

  const value = {
    crop,
    stage,
    setCrop: (next) => setSaved({ crop: next || null, stage: stage?.id ?? null }),
    setStage: (id) => setSaved({ crop, stage: id }),
  };
  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useJourney() {
  const context = useContext(JourneyContext);
  if (!context) throw new Error("useJourney must be used inside <JourneyProvider>");
  return context;
}
