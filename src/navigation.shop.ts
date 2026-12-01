// Route list for the customer-facing storefront stack — kept separate from
// RootStackParamList (the staff stack) since the two are reached by different
// account types and never need to navigate into each other (src/lib/role.ts).
// Grows through Phases 3-5: Configurator -> Cart -> Checkout -> OrderConfirmation -> Profile.
export type ShopStackParamList = {
  ShopHome: undefined;
  PropertyDetails: undefined;
  AreaSelection: undefined;
  RoomSelection: undefined;
  SeriesSelection: undefined;
  ProductSelection: undefined;
  ProductDetails: { productId: string; productCode: string };
  Cart: undefined;
  Checkout: undefined;
  PaymentSuccess: undefined;
  Profile: undefined;
};
