
import type {
  ImageJob,
  ImageTracking
} from "./imageService";

export interface Message {
  role: "user" | "assistant";
  content: string;

  mode?:
    | "chat"
    | "deep_research"
    | "image_studio";

  turnId?: string;
  image?: ImageJob;
  imagePrompt?: string;
  imageTracking?: ImageTracking;
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
}

export function createChat(): Chat {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [],
    createdAt: new Date().toISOString(),
  };
}

export function loadChats(userId: string): Chat[] {
  try {
    const data = localStorage.getItem(
      `nexus_chats_${userId}`
    );

    if (!data) return [];

    const chats = JSON.parse(data);

    return Array.isArray(chats) ? chats : [];
  } catch {
    return [];
  }
}

export function saveChats(
  userId: string,
  chats: Chat[]
) {
  localStorage.setItem(
    `nexus_chats_${userId}`,
    JSON.stringify(chats)
  );
}
