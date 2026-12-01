import type { BubbleOrder } from "./lib/orders";
import type { AttendanceParamList } from "./navigation";

export type VendorStackParamList = AttendanceParamList & {
  VendorOrders: undefined;
  VendorOrderDetail: { order: BubbleOrder };
};
