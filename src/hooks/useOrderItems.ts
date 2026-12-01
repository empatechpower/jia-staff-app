import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { BubbleOrder } from "../lib/orders";

// Ported from the web app's AdminPortal.tsx useOrderItems/fetchAllKitchenTypes/
// fetchKitchenProducts — reconstructs an order's line items by cross-joining 8
// separate catalogue/cart endpoints. Shared by admin/salesperson/vendor detail
// screens (the single most complex piece of client-side logic in this flow).

const SMALL_WIDTHS = ["L400mm", "L450mm", "L500mm"];

function getSketchImg(t: any, p: any) {
  const isSmall = SMALL_WIDTHS.includes(p?.pricing?.length);
  return isSmall ? t.sketchSmall : t.sketchBig;
}
function getRenderImg(t: any, p: any) {
  const isSmall = SMALL_WIDTHS.includes(p?.pricing?.length);
  const color = p?.internal_color;
  if (color === "Light") return isSmall ? t.photoLightSmall : t.photoLightBig;
  return isSmall ? t.photoDarkSmall : t.photoDarkBig;
}

async function fetchAllKitchenTypes(): Promise<any[]> {
  const categoryRes: any = await api.shop.series.getKitchenCategory();
  const categories = categoryRes?.response?.results ?? [];
  const typeLists = await Promise.allSettled(
    categories.map((category: any) => api.shop.series.getKitchenType(category._id)),
  );
  return typeLists.flatMap((result) =>
    result.status === "fulfilled" ? ((result.value as any)?.response?.results ?? []) : [],
  );
}

async function fetchKitchenProducts(typeIds: string[]): Promise<any[]> {
  const productLists = await Promise.allSettled(
    typeIds.map((typeId) => api.shop.products.getKitchenProducts(typeId)),
  );
  return productLists.flatMap((result) =>
    result.status === "fulfilled" ? ((result.value as any)?.response?.results ?? []) : [],
  );
}

export interface OrderRoom {
  id: string;
  name: string;
  products: any[];
  sketchImages: string[];
}

export function useOrderItems(order: BubbleOrder) {
  const [roomsForUI, setRoomsForUI] = useState<OrderRoom[]>([]);
  const [projectKitchenDetails, setProjectKitchenDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!order.project && !order._id) return;
    let cancelled = false;
    setLoading(true);
    const projectId = order.project ?? order._id;

    Promise.all([
      api.shop.cart.list(projectId),
      api.shop.rooms.listByProject(projectId),
      api.shop.portfolio.laminateColor(),
      api.shop.products.getHandleDesign(),
      api.shop.products.getAluminiumFinishing(),
      api.shop.series.list(),
      api.shop.products.listAll(),
      fetchAllKitchenTypes(),
    ])
      .then(async ([cartRes, roomRes, colorRes, handleRes, alumRes, typeRes, productRes, kitchenTypes]: any[]) => {
        if (cancelled) return;
        const cartItems = cartRes?.response?.results ?? [];
        const cartRooms = roomRes?.response?.results ?? [];
        const colors = colorRes?.response?.results ?? [];
        const handles = handleRes?.response?.results ?? [];
        const aluminium = alumRes?.response?.results ?? [];
        const typeList = typeRes?.response?.results ?? [];
        const productList = productRes?.response?.results ?? [];
        const kitchenProducts = kitchenTypes.length > 0 ? await fetchKitchenProducts(kitchenTypes.map((t: any) => t._id)) : [];
        if (cancelled) return;

        const typeMap = Object.fromEntries([...typeList, ...kitchenTypes].map((t: any) => [t._id, t]));
        const colorMap = Object.fromEntries(colors.map((c: any) => [c._id, c]));
        const handleMap = Object.fromEntries(handles.map((h: any) => [h._id, h]));
        const finishMap = Object.fromEntries(aluminium.map((a: any) => [a._id, a]));
        const productMap = Object.fromEntries(cartItems.map((p: any) => [p._id, p]));
        const pricingMap = Object.fromEntries([...productList, ...kitchenProducts].map((p: any) => [p._id, p]));
        const cartItemIdSet = new Set(cartItems.map((p: any) => p._id));

        const toDisplayProduct = (p: any) => {
          const pricing = pricingMap[p.item ?? p.kitchenItem];
          const typeData = typeMap[p.type ?? pricing?.type];
          const withPricing = { ...p, pricing };
          const kitchenImages = [pricing?.closedView, pricing?.detailingView, pricing?.sideView].filter(Boolean);
          const typeSketch = typeData ? getSketchImg(typeData, withPricing) : null;
          const typeRender = typeData ? getRenderImg(typeData, withPricing) : null;
          return {
            ...withPricing,
            code: typeData?.code ?? pricing?.code ?? null,
            width: pricing?.length ?? p.width ?? null,
            laminate_color: colorMap[p.external_color]?.colorDisplayName ?? null,
            handle_design: handleMap[p.handle_design_text]?.name ?? null,
            door_finishing: finishMap[p.selected_aluminium_doorType]?.name ?? null,
            sketchImage: typeSketch ?? kitchenImages[0] ?? kitchenImages[2] ?? null,
            renderImage: typeRender ?? kitchenImages[1] ?? kitchenImages[2] ?? kitchenImages[0] ?? null,
            blum_runner_upgrade_text: p.blum_runner_upgrade,
          };
        };

        const roomsFromRoomRecords = cartRooms
          .map((room: any) => {
            const resolvedIds = (room.items ?? []).filter((id: string) => cartItemIdSet.has(id));
            const products = resolvedIds.map((id: string) => productMap[id]).filter(Boolean).map(toDisplayProduct);
            return { id: room._id, name: room.name, products, sketchImages: products.map((p: any) => p.sketchImage).filter(Boolean) };
          })
          .filter((r: any) => r.products.length > 0);

        const roomsFromCartItems = () => {
          const byRoom = new Map<string, any[]>();
          cartItems.forEach((p: any) => {
            const key = p.room ?? "unassigned";
            if (!byRoom.has(key)) byRoom.set(key, []);
            byRoom.get(key)!.push(p);
          });
          return Array.from(byRoom.values()).map((items, index) => {
            const products = items.map(toDisplayProduct);
            return { id: items[0]?.room ?? `room-${index}`, name: `Room ${index + 1}`, products, sketchImages: products.map((p: any) => p.sketchImage).filter(Boolean) };
          });
        };

        setRoomsForUI(roomsFromRoomRecords.length > 0 ? roomsFromRoomRecords : roomsFromCartItems());
      })
      .catch(() => {
        if (!cancelled) setRoomsForUI([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [order._id, order.project]);

  useEffect(() => {
    const projectId = order.project ?? order._id;
    if (!projectId) return;
    api.shop.projects
      .getKitchenDetails(projectId)
      .then((response: any) => {
        const result = response?.response?.results ?? response?.results ?? response?.response;
        setProjectKitchenDetails(Array.isArray(result) ? result[0] ?? null : result ?? null);
      })
      .catch(() => {});
  }, [order._id, order.project]);

  return { roomsForUI, loading, projectKitchenDetails };
}
