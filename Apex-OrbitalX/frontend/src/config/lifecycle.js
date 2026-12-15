// The farming lifecycle, in order. Each stage describes itself in
// features/<id>/stage.js, so a stage can be built without touching the others.
import afterHarvest from "../features/after-harvest/stage.js";
import chooseCrop from "../features/choose-crop/stage.js";
import monitor from "../features/monitor/stage.js";
import planHarvest from "../features/plan-harvest/stage.js";
import prepareLand from "../features/prepare-land/stage.js";
import sell from "../features/sell/stage.js";
import sow from "../features/sow/stage.js";
import waterNutrients from "../features/water-nutrients/stage.js";

export const STAGES = [
  chooseCrop, prepareLand, sow, monitor, waterNutrients, planHarvest, afterHarvest, sell,
].map((stage, i) => ({ ...stage, number: i + 1 }));

// Crops the journey supports. Crop Groups and Crop Growth cover more crops.
export const JOURNEY_CROPS = ["Paddy", "Wheat", "Sugarcane"];

export const findStage = (id) => STAGES.find((s) => s.id === id) || null;
