import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { timeAgo, useConversations, type Conversation } from "../../lib/chat";
import { colors } from "../../lib/theme";

export default function ChatListPane({ accentColor, onOpen }: { accentColor: string; onOpen: (conv: Conversation) => void }) {
  const { conversations, loading } = useConversations();

  if (loading && conversations.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (conversations.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>No conversations yet</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 2 }}>
      {conversations.map((conv) => (
        <Pressable key={conv.userId} style={styles.row} onPress={() => onOpen(conv)}>
          <View style={[styles.avatar, { backgroundColor: accentColor }]}>
            <Text style={styles.avatarText}>{(conv.userName[0] ?? "?").toUpperCase()}</Text>
            {conv.unread > 0 && <View style={styles.unreadDot} />}
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.topLine}>
              <Text style={[styles.name, conv.unread > 0 && styles.nameUnread]} numberOfLines={1}>
                {conv.userName}
              </Text>
              <Text style={styles.time}>{timeAgo(conv.lastTime)}</Text>
            </View>
            <Text style={styles.lastMessage} numberOfLines={1}>
              {conv.lastMessage}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: 48, alignItems: "center" },
  muted: { fontSize: 13, color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  unreadDot: { position: "absolute", top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: "#ef4444", borderWidth: 2, borderColor: "#fff" },
  topLine: { flexDirection: "row", justifyContent: "space-between" },
  name: { fontSize: 14, fontWeight: "500", color: "#555", flex: 1 },
  nameUnread: { fontWeight: "700", color: colors.text },
  time: { fontSize: 10, color: colors.faint },
  lastMessage: { fontSize: 12, color: colors.muted },
});
