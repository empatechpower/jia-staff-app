import type { BubbleOrder } from "./lib/orders";
import type { ChatThreadParams } from "./screens/chat/ChatThreadScreen";
import type { AttendanceParamList } from "./navigation";

export type AdminStackParamList = AttendanceParamList & {
  AdminHome: undefined;
  AdminOrderDetail: { order: BubbleOrder };
  ChatThread: ChatThreadParams;
};
