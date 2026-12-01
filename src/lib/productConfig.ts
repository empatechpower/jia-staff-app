// Ported from the web app's src/components/pages/flow/configurator/productConfigData.ts —
// field names and the EMPTY_CONFIG defaults (notably ledStrip: "No", not null) must match
// exactly, since ProductDetailsScreen's validation logic depends on these defaults.
export interface ProductConfig {
  internalColor: string | null;
  externalColor: string | null;
  width: string | null;
  width_id: string | null;
  doorOption: string | null;
  sidePanel: string | null;
  addLock: string | null;
  numberOfLocks: string | null;
  ledStrip: string | null;
  handleDesign: string | null;
  handleColor: string | null;
  aluminiumFrameColor: string | null;
  aluminiumDoorFinishing: string | null;
  remarks: string;
  kitchenCasementDoorOpening: string | null;
  blumRunnerUpgrade: string | null;
}

export const EMPTY_CONFIG: ProductConfig = {
  internalColor: null,
  externalColor: null,
  width: null,
  width_id: null,
  doorOption: null,
  sidePanel: null,
  addLock: null,
  numberOfLocks: null,
  ledStrip: "No",
  handleDesign: null,
  handleColor: null,
  aluminiumFrameColor: null,
  aluminiumDoorFinishing: null,
  remarks: "",
  kitchenCasementDoorOpening: null,
  blumRunnerUpgrade: null,
};

export type SidePanelOption = { id: string; label: string; cost: number };

export const SIDE_PANEL_OPTIONS: SidePanelOption[] = [
  { id: "not-required", label: "Not Required", cost: 0 },
  { id: "upgrade-40mm", label: "Upgrade from 18mm to 40mm: + $70", cost: 70 },
  { id: "extra-18mm", label: "Add extra 18mm side panel: + $180", cost: 180 },
  { id: "extra-40mm", label: "Add extra 40mm side panel: + $250", cost: 250 },
];

export const TIMBER_DOOR_OPTIONS = ["Single Timber Door", "No Door", "With aluminium single door with full height handle"];
export const LARGE_DOOR_OPTIONS = ["Double Timber Door", "No Door", "With aluminium double door with full height handle"];

const ALUMINIUM_DOOR_OPTIONS = [
  "With aluminium single door with full height handle",
  "With aluminium double door with full height handle",
];
const TIMBER_DOOR_SELECTIONS = ["Single Timber Door", "Double Timber Door"];

export function doorOptionsForWidth(width: string | null): string[] {
  if (!width) return TIMBER_DOOR_OPTIONS;
  const isLarge = ["800mm", "900mm", "1000mm"].includes(width);
  return isLarge ? LARGE_DOOR_OPTIONS : TIMBER_DOOR_OPTIONS;
}

export function isAluminiumDoor(doorOption: string | null): boolean {
  return !!doorOption && ALUMINIUM_DOOR_OPTIONS.includes(doorOption);
}

export function isTimberDoor(doorOption: string | null): boolean {
  return !!doorOption && TIMBER_DOOR_SELECTIONS.includes(doorOption);
}

type LengthRow = {
  length?: string;
  withDoor15: number;
  withDoor20: number;
  withoutDoor15: number;
  withoutDoor20: number;
  ledPrice: number;
  casementDoor: number;
  slidingDoor: number;
};

// Field names come straight off the Bubble response, trailing spaces included —
// these are the literal keys the API returns, not typos to "fix".
export function cleanLength(item: any): LengthRow | null {
  if (!item) return null;
  return {
    length: item?.length,
    withDoor15: item["15% with door "] ?? 0,
    withDoor20: item["20% with door"] ?? 0,
    withoutDoor15: item["15% without door price"] ?? 0,
    withoutDoor20: item["20% without door"] ?? 0,
    ledPrice: item["led light price"] ?? 0,
    casementDoor: item["casement door price"] ?? 0,
    slidingDoor: item["sliding door price "] ?? 0,
  };
}

function extractNumber(val: any): number {
  return Number(String(val).match(/\d+/)?.[0] || 0);
}

export { extractNumber };

type PriceInputs = {
  cfg: ProductConfig;
  type: any;
  lengthData: LengthRow | null;
  isKitchenProduct: boolean;
  drawerCount: number;
  selectedKitchenProduct: any;
};

function getBasePrices({ cfg, lengthData, isKitchenProduct, selectedKitchenProduct }: PriceInputs) {
  if (isKitchenProduct) {
    return {
      original: selectedKitchenProduct?.sellingPrice ?? 0,
      discounted: selectedKitchenProduct?.retailPrice ?? 0,
    };
  }
  const isDoor = isTimberDoor(cfg.doorOption) || isAluminiumDoor(cfg.doorOption);
  return isDoor
    ? { original: lengthData?.withDoor15 || 0, discounted: lengthData?.withDoor20 || 0 }
    : { original: lengthData?.withoutDoor15 || 0, discounted: lengthData?.withoutDoor20 || 0 };
}

// Exact port of the web app's calculatePrices(): add-ons apply the same delta to
// both the original and discounted totals (add-ons aren't themselves discounted),
// and handle design / aluminium finish selections carry NO price surcharge at all.
export function calculatePrices(inputs: PriceInputs): { original: number; discounted: number } {
  const { cfg, type, lengthData, isKitchenProduct, drawerCount } = inputs;
  if (!type || (!isKitchenProduct && !lengthData)) {
    return { original: 0, discounted: 0 };
  }

  const base = getBasePrices(inputs);
  let original = base.original;
  let discounted = base.discounted;

  const add = (v: number) => {
    if (!v) return;
    original += v;
    discounted += v;
  };

  if (cfg.ledStrip === "Yes" && type?.ledLight) {
    add(lengthData?.ledPrice || 0);
  }

  if (cfg.blumRunnerUpgrade === "Yes") {
    add(isKitchenProduct ? drawerCount * 50 : (type?.numberOfDrawers || 0) * (type?.blumRunnerCost || 0));
  }

  if (cfg.addLock === "Yes") {
    add(Number(cfg.numberOfLocks || 0) * 15);
  }

  if (cfg.sidePanel) {
    const selected = SIDE_PANEL_OPTIONS.find((o) => o.id === cfg.sidePanel);
    add(selected?.cost || 0);
  }

  return { original, discounted };
}
