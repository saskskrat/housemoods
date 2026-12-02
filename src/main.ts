import { HouseMoodsAppCard } from "./appcard";
import { HouseMoodsCard } from "./card";
import { HouseMoodsCardEditor } from "./editor";

if (!customElements.get("housemoods-card")) customElements.define("housemoods-card", HouseMoodsCard);
if (!customElements.get("housemoods-card-editor")) customElements.define("housemoods-card-editor", HouseMoodsCardEditor);
if (!customElements.get("housemoods-app-card")) customElements.define("housemoods-app-card", HouseMoodsAppCard);

interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
  preview: boolean;
}
const w = window as unknown as { customCards?: CustomCardEntry[] };
w.customCards = w.customCards ?? [];
if (!w.customCards.some((c) => c.type === "housemoods-card")) {
  w.customCards.push({
    type: "housemoods-card",
    name: "HouseMoods Card",
    description: "One-tap lights, music and overlay easter eggs for the occasions in your home.",
    preview: false,
  });
}
if (!w.customCards.some((c) => c.type === "housemoods-app-card")) {
  w.customCards.push({
    type: "housemoods-app-card",
    name: "HouseMoods (app)",
    description: "Holiday controls for the HouseMoods app. Add one launcher card, or one card per holiday that appears only in season.",
    preview: false,
  });
}
