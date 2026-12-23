import type { Metadata } from "next";
import { ChatClient } from "@/components/ChatClient";

export const metadata: Metadata = {
  title: "Cinema Chat — SamsMovie Hub",
  description:
    "Have multi-turn conversations about films, directors, endings, and personalized watchlists with saved conversation history.",
};

export default function ChatPage() {
  return <ChatClient />;
}
