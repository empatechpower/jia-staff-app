import type { PaymentRequest } from "./lib/payments";
import type { AttendanceParamList } from "./navigation";

export type AccountsStackParamList = AttendanceParamList & {
  AccountsHome: undefined;
  AccountsProcess: { request: PaymentRequest };
};
