import type { BubbleOrder } from "./lib/orders";
import type { ChatThreadParams } from "./screens/chat/ChatThreadScreen";
import type { AttendanceParamList } from "./navigation";

export type SalespersonStackParamList = AttendanceParamList & {
  SalespersonHome: undefined;
  SalespersonOrderDetail: { order: BubbleOrder };
  ChatThread: ChatThreadParams;
  PaymentRequestForm: { editingId?: string } | undefined;
};
