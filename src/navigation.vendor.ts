import type { BubbleOrder } from "./lib/orders";

export type VendorStackParamList = {
  VendorOrders: undefined;
  VendorOrderDetail: { order: BubbleOrder };
};
