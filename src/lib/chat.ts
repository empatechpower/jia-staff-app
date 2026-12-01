import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// Ported from the web app's AdminPortal.tsx ChatPanel — conversation grouping
// + 10s polling, shared by admin and salesperson.

export interface BubbleMessage {
  _id: string;
  from_user: string;
  to_user: string;
  body: string;
  sender_role: string;
  read: boolean;
  "Created Date": number;
  from_user_email?: string;
  to_user_email?: string;
  from_user_name?: string;
  to_user_name?: string;
}

export interface Conversation {
  userId: string;
  userName: string;
  userEmail: string;
  lastMessage: string;
  lastTime: number;
  unread: number;
  messages: BubbleMessage[];
}

export function buildConversations(msgs: BubbleMessage[]): Conversation[] {
  const convMap = new Map<string, Conversation>();
  msgs.forEach((msg) => {
    const isFromCustomer = msg.sender_role === "customer";
    const customerId = isFromCustomer ? msg.from_user : msg.to_user;
    const customerName = isFromCustomer ? msg.from_user_name || msg.from_user_email || customerId : msg.to_user_name || msg.to_user_email || msg.to_user;
    const customerEmail = isFromCustomer ? msg.from_user_email || "" : msg.to_user_email || "";
    if (!convMap.has(customerId)) {
      convMap.set(customerId, { userId: customerId, userName: customerName, userEmail: customerEmail, lastMessage: msg.body, lastTime: msg["Created Date"], unread: 0, messages: [] });
    }
    const conv = convMap.get(customerId)!;
    conv.messages.push(msg);
    if (msg["Created Date"] > conv.lastTime) {
      conv.lastMessage = msg.body;
      conv.lastTime = msg["Created Date"];
    }
    if (isFromCustomer && !msg.read) conv.unread += 1;
  });
  convMap.forEach((c) => c.messages.sort((a, b) => a["Created Date"] - b["Created Date"]));
  return Array.from(convMap.values()).sort((a, b) => b.lastTime - a.lastTime);
}

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res: any = await api.admin.listConversations();
      const msgs: BubbleMessage[] = res?.response?.results ?? [];
      setConversations(buildConversations(msgs));
    } catch {
      // keep what's on screen
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const i = setInterval(refresh, 10000);
    return () => clearInterval(i);
  }, [refresh]);

  return { conversations, loading, refresh };
}

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
}
