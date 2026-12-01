import type { PaymentRequest } from "./lib/payments";

export type AccountsStackParamList = {
  AccountsHome: undefined;
  AccountsProcess: { request: PaymentRequest };
};
