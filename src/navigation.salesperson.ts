import type { BubbleOrder } from "./lib/orders";
import type { ChatThreadParams } from "./screens/chat/ChatThreadScreen";

export type SalespersonStackParamList = {
  SalespersonHome: undefined;
  SalespersonOrderDetail: { order: BubbleOrder };
  ChatThread: ChatThreadParams;
  PaymentRequestForm: { editingId?: string } | undefined;
};
