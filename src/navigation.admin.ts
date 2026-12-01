import type { BubbleOrder } from "./lib/orders";
import type { ChatThreadParams } from "./screens/chat/ChatThreadScreen";

export type AdminStackParamList = {
  AdminHome: undefined;
  AdminOrderDetail: { order: BubbleOrder };
  ChatThread: ChatThreadParams;
};
