export interface ChatRequest {
  user_id: string;
  session_id: string;
  message: string;
  model?: string;
  turn_id?: string;

}

export interface ChatResponse {
  success: boolean;
  answer: string;
  provider?: string;
  model?: string;
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  vendor: string;
  context_length: number | null;
  supports_tools: boolean;
  supports_reasoning: boolean;
  supports_vision: boolean;
  free: boolean;
}

export interface ModelsResponse {
  success: boolean;
  provider?: string;
  models: AIModel[];
  updated_at?: string;
}

export interface BranchMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BranchResponse {
  success: boolean;
  session_id: string;
  seeded_messages: number;
}

interface StreamEvent {
  type?: string;
  content?: string;
  success?: boolean;
  answer?: string;
  message?: string;

  metadata?: {
    nodeId?: string;
    nodeName?: string;
    timestamp?: number;
    runIndex?: number;
    itemIndex?: number;
  };
}

// n8n workflow node IDs

const MAIN_AGENT_ID =
  "e9f85d5b-aafc-4d02-b931-9059fab3d0a1";

const FINAL_ANSWER_NODE_ID =
  "3abc6042-aa84-435c-b2b5-e4010814544e";

// Normal chat API

export async function sendMessage(
  data: ChatRequest
): Promise<ChatResponse> {
  const response = await fetch("/api/nexus/chat", {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(data),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.answer ||
      result?.message ||
      `API Error: ${response.status}`
    );
  }

  if (typeof result.answer !== "string") {
    throw new Error("Invalid chatbot response");
  }

  return result;
}

// Dynamic free model catalogue

export async function getModels(): Promise<AIModel[]> {
  const response = await fetch("/api/nexus/models", {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Unable to fetch models: ${response.status}`
    );
  }

  const data: ModelsResponse = await response.json();

  if (!data.success || !Array.isArray(data.models)) {
    throw new Error("Model catalogue unavailable");
  }

  return data.models.filter(
    (model) =>
      model.free === true &&
      typeof model.id === "string"
  );
}

// Create independent conversation branch

export async function createBranch(
  messages: BranchMessage[],
  signal?: AbortSignal
): Promise<BranchResponse> {
  const response = await fetch(
    "/api/nexus/chat/branch",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({ messages }),
      signal,
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(
      result?.message ||
      "Unable to create conversation branch"
    );
  }

  if (
    typeof result.session_id !== "string" ||
    !result.session_id ||
    result.seeded_messages !== messages.length
  ) {
    throw new Error(
      "Invalid conversation branch response"
    );
  }

  return result;
}

// Real-time streaming with final answer verification

export async function streamMessage(
  data: ChatRequest,
  onUpdate: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch(
    "/api/nexus/chat/stream",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(data),
      signal,
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      error?.answer ||
      error?.message ||
      `Streaming API error: ${response.status}`
    );
  }

  if (!response.body) {
    throw new Error("Streaming response unavailable");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");

  let buffer = "";

  let liveText = "";
  let finalText = "";

  let mainStarted = false;
  let mainCompleted = false;

  let finalStarted = false;
  let finalCompleted = false;

  function processLine(line: string) {
    if (!line.trim()) return;

    const event: StreamEvent = JSON.parse(line);

    if (!event || typeof event !== "object") {
      throw new Error("Invalid streaming event");
    }

    // Ignore connection heartbeat

    if (event.type === "keepalive") {
      return;
    }

    // Handle errors

    if (event.success === false) {
      throw new Error(
        event.answer ||
        event.message ||
        "Request failed"
      );
    }

    if (event.type === "error") {
      throw new Error(
        event.message ||
        event.content ||
        "AI generation failed"
      );
    }

    const nodeId = event.metadata?.nodeId;

    // ====================================
    // FINAL AUTHORITATIVE ANSWER
    // ====================================

    if (nodeId === FINAL_ANSWER_NODE_ID) {

      switch (event.type) {

        case "begin":
          finalStarted = true;
          finalCompleted = false;
          finalText = "";
          break;

        case "item":
          if (
            finalStarted &&
            !finalCompleted &&
            typeof event.content === "string"
          ) {
            finalText += event.content;
          }
          break;

        case "end":
          if (finalStarted) {
            finalCompleted = true;

            if (finalText.trim()) {

              if (liveText !== finalText) {
                console.warn(
                  "[Nexus AI] Live stream reconciled with final answer."
                );
              }

              // Replace streamed answer completely
              liveText = finalText;

              onUpdate(finalText);
            }
          }

          break;
      }

      return;
    }

    // ====================================
    // MAIN AI AGENT LIVE STREAM
    // ====================================

    if (nodeId === MAIN_AGENT_ID) {

      // Ignore late events after final response starts

      if (finalStarted) return;

      switch (event.type) {

        case "begin":
          mainStarted = true;
          mainCompleted = false;
          liveText = "";

          onUpdate("");
          break;

        case "item":
          if (
            mainStarted &&
            !mainCompleted &&
            typeof event.content === "string" &&
            event.content.length > 0
          ) {
            liveText += event.content;

            onUpdate(liveText);
          }

          break;

        case "end":
          if (mainStarted) {
            mainCompleted = true;
          }

          break;
      }

      return;
    }

    // Ignore research and other internal node output
  }

  try {
    while (true) {
      signal?.throwIfAborted();

      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      const lines = buffer.split("\n");

      // Preserve partial JSON across network chunks

      buffer = lines.pop() ?? "";

      for (const line of lines) {
        processLine(line);
      }
    }

    // Flush remaining UTF-8 bytes

    buffer += decoder.decode();

    if (buffer.trim()) {
      processLine(buffer);
    }

    signal?.throwIfAborted();

    // Only accept verified final response

    if (finalCompleted && finalText.trim()) {
      return finalText;
    }

    // Never silently save unverified output

    throw new Error(
      "Final answer verification failed. Response may be incomplete."
    );

  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}