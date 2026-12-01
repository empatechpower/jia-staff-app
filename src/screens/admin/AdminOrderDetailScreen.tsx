import React, { useCallback, useEffect, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, fetchAllBubblePages } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { BubbleOrder } from "../../lib/orders";
import type { BubbleSalesperson } from "../../lib/users";
import OrderDetailScreen from "../../components/orders/OrderDetailScreen";
import type { AdminStackParamList } from "../../navigation.admin";

type Props = NativeStackScreenProps<AdminStackParamList, "AdminOrderDetail">;

export default function AdminOrderDetailScreen({ route }: Props) {
  const { email } = useAuth();
  const [salespersons, setSalespersons] = useState<BubbleSalesperson[]>([]);

  useEffect(() => {
    fetchAllBubblePages<any>((cursor) => api.admin.listUsers(cursor))
      .then((users) => setSalespersons(users.filter((u: any) => u.userRole === "salesperson" || u.userRole === "admin")))
      .catch(() => {});
  }, []);

  const refetchOrder = useCallback(async (): Promise<BubbleOrder | null> => {
    const res: any = await api.admin.listOrders();
    const results: BubbleOrder[] = res?.response?.results ?? [];
    return results.find((o) => o._id === route.params.order._id) ?? null;
  }, [route.params.order._id]);

  return (
    <OrderDetailScreen
      order={route.params.order}
      isAdmin
      actorName={email.split("@")[0]}
      actorEmail={email}
      salespersons={salespersons}
      refetchOrder={refetchOrder}
    />
  );
}
