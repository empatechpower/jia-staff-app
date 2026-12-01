import React, { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { timeAgo, useConversations } from "../../lib/chat";
import { colors } from "../../lib/theme";

export interface ChatThreadParams {
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  accentColor: string;
}

// Shared by the admin and salesperson stacks — each declares a "ChatThread"
// route with this exact param shape (see navigation.admin.ts / navigation.salesperson.ts).
export default function ChatThreadScreen({ route }: { route: { params: ChatThreadParams } }) {
  const { userId, userName, accentColor, role } = route.params;
  const { conversations, refresh } = useConversations();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const activeConv = conversations.find((c) => c.userId === userId);
  const messages = activeConv?.messages ?? [];

  async function handleSend() {
    if (!message.trim() || sending) return;
    setSending(true);
    try {
      await api.admin.sendMessage(userId, message.trim(), role);
      setMessage("");
      await refresh();
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        data={messages}
        keyExtractor={(m) => m._id}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        renderItem={({ item }) => {
          const isMine = item.sender_role !== "customer";
          return (
            <View style={[styles.bubbleRow, isMine && styles.bubbleRowMine]}>
              <View style={[styles.bubble, isMine ? { backgroundColor: accentColor } : styles.bubbleTheirs]}>
                <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>{item.body}</Text>
                <Text style={[styles.bubbleTime, isMine && styles.bubbleTimeMine]}>{timeAgo(item["Created Date"])}</Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>No messages with {userName} yet.</Text>
        }
      />
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type a message…"
          value={message}
          onChangeText={setMessage}
          multiline
        />
        <Pressable style={[styles.sendBtn, { backgroundColor: accentColor }, (!message.trim() || sending) && styles.sendBtnDisabled]} onPress={handleSend} disabled={!message.trim() || sending}>
          <Text style={styles.sendText}>{sending ? "…" : "Send"}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { textAlign: "center", fontSize: 13, color: colors.muted, marginTop: 32 },
  bubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
  bubbleRowMine: { justifyContent: "flex-end" },
  bubble: { maxWidth: "78%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleTheirs: { backgroundColor: "#f3f4f6" },
  bubbleText: { fontSize: 14, color: colors.text },
  bubbleTextMine: { color: "#fff" },
  bubbleTime: { fontSize: 10, color: colors.faint, marginTop: 4 },
  bubbleTimeMine: { color: "rgba(255,255,255,0.7)" },
  inputRow: { flexDirection: "row", gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  input: { flex: 1, backgroundColor: colors.bg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text, maxHeight: 100 },
  sendBtn: { borderRadius: 14, paddingHorizontal: 16, justifyContent: "center" },
  sendBtnDisabled: { opacity: 0.5 },
  sendText: { color: "#fff", fontWeight: "600", fontSize: 14 },
});
