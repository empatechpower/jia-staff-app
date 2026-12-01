import React, { useCallback } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { BubbleOrder } from "../../lib/orders";
import OrderDetailScreen from "../../components/orders/OrderDetailScreen";
import type { SalespersonStackParamList } from "../../navigation.salesperson";

type Props = NativeStackScreenProps<SalespersonStackParamList, "SalespersonOrderDetail">;

export default function SalespersonOrderDetailScreen({ route }: Props) {
  const { email } = useAuth();

  const refetchOrder = useCallback(async (): Promise<BubbleOrder | null> => {
    const res: any = await api.admin.listAssignedOrders();
    const results: BubbleOrder[] = res?.response?.results ?? [];
    return results.find((o) => o._id === route.params.order._id) ?? null;
  }, [route.params.order._id]);

  return (
    <OrderDetailScreen
      order={route.params.order}
      isAdmin={false}
      actorName={email.split("@")[0]}
      actorEmail={email}
      refetchOrder={refetchOrder}
    />
  );
}
