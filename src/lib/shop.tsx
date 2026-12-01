import React, { createContext, useContext, useState } from "react";

// Mirrors the slice of the web app's useApp() state that the configurator flow
// needs (propertyInfo, numberOfRooms, selectedArea/Room/Series/Product) — kept
// as its own small context rather than growing AuthContext, since none of this
// is session state and all of it resets once a project flow finishes or restarts.
export type PropertyInfo = {
  projectId: string;
  propertyType: string;
  ownership: "own" | "rented";
  zipCode: string;
  unit: string;
  keyDate: string;
};

type ShopState = {
  propertyInfo: PropertyInfo | null;
  numberOfRooms: number;
  selectedArea: "wardrobe" | "kitchen" | null;
  selectedRoomId: string;
  selectedRoomName: string;
  selectedSeriesId: string;
  selectedSeriesName: string;
  selectedProductId: string;
  selectedProductName: string;
};

type ShopContextValue = ShopState & {
  setPropertyInfo: (info: PropertyInfo) => void;
  setNumberOfRooms: (n: number) => void;
  setSelectedArea: (area: "wardrobe" | "kitchen") => void;
  setSelectedRoom: (id: string, name: string) => void;
  setSelectedSeries: (id: string, name: string) => void;
  setSelectedProduct: (id: string, name: string) => void;
};

const initialState: ShopState = {
  propertyInfo: null,
  numberOfRooms: 0,
  selectedArea: null,
  selectedRoomId: "",
  selectedRoomName: "",
  selectedSeriesId: "",
  selectedSeriesName: "",
  selectedProductId: "",
  selectedProductName: "",
};

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ShopState>(initialState);

  const value: ShopContextValue = {
    ...state,
    setPropertyInfo: (info) => setState((s) => ({ ...s, propertyInfo: info })),
    setNumberOfRooms: (n) => setState((s) => ({ ...s, numberOfRooms: n })),
    setSelectedArea: (area) => setState((s) => ({ ...s, selectedArea: area })),
    setSelectedRoom: (id, name) => setState((s) => ({ ...s, selectedRoomId: id, selectedRoomName: name })),
    setSelectedSeries: (id, name) => setState((s) => ({ ...s, selectedSeriesId: id, selectedSeriesName: name })),
    setSelectedProduct: (id, name) => setState((s) => ({ ...s, selectedProductId: id, selectedProductName: name })),
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
