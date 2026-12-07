import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import type { FormEvent } from "react";

import {
  Orbit,
  ArrowUp,
  Plus,
  Globe,
  Brain,
  MessageSquare,
  Pencil,
  Trash2,
  Copy,
  Check,
  Square,
  RefreshCw,
  Download,
  FileText,
  ImagePlus,
  ArrowDown,
} from "lucide-react";

import {
  streamMessage,
  getModels,
  createBranch,
} from "./services/chatService";

import type { AIModel } from "./services/chatService";

import {
  createChat,
  loadChats,
  saveChats,
} from "./services/chatStorage";

import type { Chat } from "./services/chatStorage";

import { downloadResponse } from "./services/downloadService";

import ModelSelector from "./components/ModelSelector";
import MarkdownMessage from "./components/MarkdownMessage";

import ResearchProgress from "./components/ResearchProgress";

import {
  startResearch,
  getResearchStatus
} from "./services/researchService";

import type {
  ResearchStage
} from "./services/researchService";

import "./App.css";
import "./ResearchIntegration.css";
import "./ImageIntegration.css";
import ImageComposer from "./components/ImageComposer";
import ImageMessage from "./components/ImageMessage";
import ImageJobTracker from "./components/ImageJobTracker";
import { generateImage, isImageJobFinished } from "./services/imageService";
import type { ImageStyle, ImageUpdate, ImageTracking } from "./services/imageService";

const DEFAULT_MODEL = "qwen/qwen3.8-omni-flash:free";

// ======================================
// USER IDENTIFICATION
// ======================================

function getUserId(): string {
  let userId = localStorage.getItem("nexus_user_id");

  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem("nexus_user_id", userId);
  }

  return userId;
}

// ======================================
// MAIN APPLICATION
// ======================================

export default function App() {
  const [userId] = useState(getUserId);
  const [mode, setMode] = useState<
    "chat" | "deep_research" | "image_studio"
  >("chat");
  const [imageStyle, setImageStyle] = useState<ImageStyle>("Auto");
  const [showScrollButton, setShowScrollButton] = useState(false);
  const followScroll = useRef(true);

  const [researchRun, setResearchRun] = useState<{
    requestId: string;
    sessionId: string;
    stage: ResearchStage | null;
    visitedStages: ResearchStage[];
    elapsedTime: number;
    reportReady: boolean;
  } | null>(null);

  const [chats, setChats] = useState<Chat[]>(() => {
    const savedChats = loadChats(userId);

    return savedChats.length
      ? savedChats
      : [createChat()];
  });

  const [activeId, setActiveId] = useState(() => {
    const savedId = localStorage.getItem(
      "nexus_active_chat"
    );

    return chats.some((chat) => chat.id === savedId)
      ? savedId!
      : chats[0].id;
  });

  // Model states

  const [models, setModels] = useState<AIModel[]>([]);

  const [selectedModel, setSelectedModel] = useState(
    () =>
      localStorage.getItem("nexus_selected_model") ||
      DEFAULT_MODEL
  );

  const [modelsLoading, setModelsLoading] =
    useState(true);

  const [modelsError, setModelsError] =
    useState("");

  // Chat states

  const [input, setInput] = useState("");

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [streamingText, setStreamingText] =
    useState("");

  const [copiedIndex, setCopiedIndex] =
    useState<number | null>(null);

  // Generation timer

  const [elapsedTime, setElapsedTime] =
    useState(0);

  const [generationTime, setGenerationTime] =
    useState<number | null>(null);

  // References

  const abortRef =
    useRef<AbortController | null>(null);

  const bottomRef =
    useRef<HTMLDivElement>(null);

  const messagesRef =
    useRef<HTMLElement>(null);

  const copyTimerRef =
    useRef<number | null>(null);

  // Active conversation

  const activeChat =
    chats.find((chat) => chat.id === activeId) ||
    chats[0];

  const messages = activeChat.messages;

  const activeModel = models.find(
    (model) => model.id === selectedModel
  );

  const chatModelAvailable =
    activeModel?.free === true &&
    activeModel?.supports_tools === true;

  const canSendChat = !loading && chatModelAvailable;
  const canSend = !loading &&
    (mode !== "chat" || chatModelAvailable);
  const researchStage = researchRun?.stage;
  const researchReportReady = researchRun?.reportReady;

  // ======================================
  // LOCAL CHAT PERSISTENCE
  // ======================================

  useEffect(() => {
    saveChats(userId, chats);
  }, [userId, chats]);

  useEffect(() => {
    localStorage.setItem(
      "nexus_active_chat",
      activeId
    );
  }, [activeId]);

  useEffect(() => {
    localStorage.setItem(
      "nexus_selected_model",
      selectedModel
    );
  }, [selectedModel]);

  // ======================================
  // AUTO SCROLL
  // ======================================

  useEffect(() => {
    followScroll.current = true;
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [activeId]);

  useEffect(() => {
    const el = messagesRef.current;
    if (el && followScroll.current) el.scrollTop = el.scrollHeight;
  }, [messages, streamingText, loading, researchStage, researchReportReady]);

  function handleMessageScroll() {
    const el = messagesRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    followScroll.current = nearBottom;
    setShowScrollButton(!nearBottom);
  }

  function scrollToLatest() {
    followScroll.current = true;
    setShowScrollButton(false);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  // ======================================
  // GENERATION TIMER
  // ======================================

  useEffect(() => {
    if (!loading) return;

    const start = performance.now();

    const interval = window.setInterval(() => {
      setElapsedTime(
        (performance.now() - start) / 1000
      );
    }, 100);

    return () => {
      window.clearInterval(interval);
    };
  }, [loading]);

  // ======================================
  // MODEL CATALOGUE
  // ======================================

  const refreshModels = useCallback(async () => {
    setModelsLoading(true);
    setModelsError("");

    try {
      const availableModels = await getModels();

      setModels(availableModels);
    } catch (err) {
      setModelsError(
        err instanceof Error
          ? err.message
          : "Unable to load models"
      );
    } finally {
      setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshModels();

    const interval = window.setInterval(() => {
      void refreshModels();
    }, 60000);

    return () => {
      window.clearInterval(interval);
    };
  }, [refreshModels]);

  // Cleanup

  useEffect(() => {
    return () => {
      abortRef.current?.abort();

      if (copyTimerRef.current !== null) {
        window.clearTimeout(
          copyTimerRef.current
        );
      }
    };
  }, []);

  // ======================================
  // CHAT MANAGEMENT
  // ======================================

  function resetChatView() {
    followScroll.current = true;
    setShowScrollButton(false);
    setInput("");
    setError("");
    setStreamingText("");
    setResearchRun(null);
    setGenerationTime(null);
    setCopiedIndex(null);
  }

  function newChat() {
    if (loading || abortRef.current) return;

    const chat = createChat();

    setChats((previous) => [
      chat,
      ...previous,
    ]);

    setActiveId(chat.id);

    resetChatView();
  }

  function selectChat(chatId: string) {
    if (loading || abortRef.current) return;

    setActiveId(chatId);

    resetChatView();
  }

  function renameChat(chat: Chat) {
    const title = window.prompt(
      "Rename chat",
      chat.title
    );

    if (!title?.trim()) return;

    setChats((previous) =>
      previous.map((item) =>
        item.id === chat.id
          ? {
              ...item,
              title: title.trim(),
            }
          : item
      )
    );
  }

  function deleteChat(chatId: string) {
    if (loading || abortRef.current) return;

    const confirmed = window.confirm(
      "Remove this chat from local history?"
    );

    if (!confirmed) return;

    const remaining = chats.filter(
      (chat) => chat.id !== chatId
    );

    if (remaining.length === 0) {
      const chat = createChat();

      setChats([chat]);
      setActiveId(chat.id);
    } else {
      setChats(remaining);

      if (activeId === chatId) {
        setActiveId(remaining[0].id);
      }
    }

    resetChatView();
  }

  function selectModel(model: string) {
    if (loading || abortRef.current) return;

    setSelectedModel(model);
    setError("");
  }

  // ======================================
  // COPY RESPONSE
  // ======================================

  async function copyResponse(
    content: string,
    index: number
  ) {
    try {
      await navigator.clipboard.writeText(
        content
      );

      setCopiedIndex(index);

      if (copyTimerRef.current !== null) {
        window.clearTimeout(
          copyTimerRef.current
        );
      }

      copyTimerRef.current =
        window.setTimeout(() => {
          setCopiedIndex(null);
        }, 2000);
    } catch {
      setError("Unable to copy response.");
    }
  }

  // ======================================
  // DOWNLOAD RESPONSE
  // ======================================

  function handleDownload(
    content: string,
    format: "md" | "txt"
  ) {
    try {
      downloadResponse(
        content,
        activeChat.title,
        format
      );
    } catch {
      setError("Unable to download response.");
    }
  }

  // ======================================
  // STOP GENERATION
  // ======================================

  function stopGeneration() {
    abortRef.current?.abort();
  }

  // ======================================
  // SAVE ASSISTANT RESPONSE
  // ======================================

  function appendAssistant(
    sessionId: string,
    content: string,
    turnId: string
  ) {
    setChats((previous) =>
      previous.map((chat) =>
        chat.id === sessionId
          ? {
              ...chat,

              messages: [
                ...chat.messages,
                {
                  role: "assistant",
                  content,
                  turnId,
                  imageTracking: { state: "discover", startedAt: Date.now(), expectJob: false },
                },
              ],
            }
          : chat
      )
    );
  }

  // ======================================
  // AI GENERATION
  // ======================================

  async function runGeneration(
    text: string,
    branchHistory?: Chat["messages"],
    branchTitle?: string
  ) {
    const cleanText = text.trim();

    if (
      !cleanText ||
      loading ||
      abortRef.current
    ) {
      return;
    }

    if (!canSendChat) {
      setError(
        "Please select an available AI model."
      );

      return;
    }

    const controller = new AbortController();

    abortRef.current = controller;

    const requestModel = selectedModel;
    const turnId = crypto.randomUUID();
    followScroll.current = true;
    const startTime = performance.now();

    let sessionId = activeChat.id;
    let accumulatedText = "";

    setResearchRun(null);
    setMode("chat");
    setError("");
    setStreamingText("");
    setElapsedTime(0);
    setGenerationTime(null);
    setCopiedIndex(null);
    setLoading(true);

    try {
      // Create independent conversation branch

      if (branchHistory !== undefined) {
        const result = await createBranch(
          branchHistory.filter(m => m.mode !== "image_studio").map(m => ({ role: m.role, content: m.content })),
          controller.signal
        );

        controller.signal.throwIfAborted();

        sessionId = result.session_id;

        const branch: Chat = {
          ...createChat(),

          id: sessionId,

          title:
            branchTitle ||
            cleanText.slice(0, 40),

          messages: [
            ...branchHistory.map(m => ({ ...m, imageTracking: undefined, image: m.image?.status === "succeeded" ? m.image : undefined })),
            {
              role: "user",
              content: cleanText,
              turnId,
            },
          ],
        };

        setChats((previous) => [
          branch,
          ...previous,
        ]);

        setActiveId(sessionId);
      } else {
        // Add user message to existing chat

        setChats((previous) =>
          previous.map((chat) =>
            chat.id === sessionId
              ? {
                  ...chat,

                  title: chat.messages.length
                    ? chat.title
                    : cleanText.slice(0, 40),

                  messages: [
                    ...chat.messages,
                    {
                      role: "user",
                      content: cleanText,
                      turnId,
                    },
                  ],
                }
              : chat
          )
        );
      }

      setInput("");

      // Start streaming

      const answer = await streamMessage(
        {
          user_id: userId,
          session_id: sessionId,
          message: cleanText,
          model: requestModel,
          turn_id: turnId,
        },

        (updatedText) => {
          accumulatedText = updatedText;

          setStreamingText(updatedText);
        },

        controller.signal
      );

      // Save authoritative final response

      appendAssistant(
        sessionId,
        answer,
        turnId
      );

      setGenerationTime(
        (performance.now() - startTime) /
          1000
      );
    } catch (err) {
      if (controller.signal.aborted) {
        if (accumulatedText.trim()) {
          appendAssistant(
            sessionId,

            accumulatedText +
              "\n\n*Response interrupted by user.*",
            turnId
          );
        }

        setError(
          "Stopped receiving response."
        );
      } else {
        if (accumulatedText.trim()) {
          appendAssistant(
            sessionId,

            accumulatedText +
              "\n\n*Response incomplete.*",
            turnId
          );
        }

        setError(
          err instanceof Error
            ? err.message
            : "Unable to generate response."
        );
      }
    } finally {
      abortRef.current = null;

      setStreamingText("");
      setLoading(false);
    }
  }
  // ======================================
  // DEEP RESEARCH
  // ======================================

  async function runDeepResearch(text: string) {
    const cleanText = text.trim();
    if (!cleanText || loading || abortRef.current) return;
    if (cleanText.length > 10000) {
      setError("Research question must be 10,000 characters or fewer.");
      return;
    }

    const sessionId = activeChat.id;
    const requestId = crypto.randomUUID();
    const controller = new AbortController();
    const startedAt = Date.now();
    let finished = false;
    let backendFailed = false;
    let terminalStatus = false;
    let pollTimer: number | undefined;

    abortRef.current = controller;
    setLoading(true);
    setError("");
    setStreamingText("");
    setInput("");
    setElapsedTime(0);
    setGenerationTime(null);
    setCopiedIndex(null);
    setResearchRun({
      requestId,
      sessionId,
      stage: null,
      visitedStages: [],
      elapsedTime: 0,
      reportReady: false,
    });

    setChats(previous => previous.map(chat =>
      chat.id === sessionId
        ? {
            ...chat,
            title: chat.messages.length ? chat.title : cleanText.slice(0, 40),
            messages: [...chat.messages, {
              role: "user" as const,
              content: cleanText,
              mode: "deep_research" as const,
            }],
          }
        : chat
    ));

    const statusRequest = {
      request_id: requestId,
      user_id: userId,
      session_id: sessionId,
    };

    const elapsedTimer = window.setInterval(() => {
      setResearchRun(previous => previous?.requestId === requestId
        ? { ...previous, elapsedTime: Math.floor((Date.now() - startedAt) / 1000) }
        : previous
      );
    }, 1000);

    async function pollStatus() {
      if (finished || terminalStatus || controller.signal.aborted) return;
      try {
        const response = await getResearchStatus(statusRequest, controller.signal);
        if (finished || controller.signal.aborted || !response.success) return;

        if (response.status === "FAILED") {
          backendFailed = true;
          terminalStatus = true;
          controller.abort();
          return;
        }

        if (response.status === "COMPLETED") {
          terminalStatus = true;
          setResearchRun(previous => previous?.requestId === requestId
            ? { ...previous, reportReady: true }
            : previous
          );
          return;
        }

        if (response.status === "RUNNING" && response.stage &&
            response.stage !== "COMPLETED" && response.stage !== "FAILED") {
          const currentStage = response.stage;
          setResearchRun(previous => previous?.requestId === requestId
            ? {
                ...previous,
                stage: currentStage,
                visitedStages: [...new Set([...previous.visitedStages, currentStage])],
              }
            : previous
          );
        }
      } catch (err) {
        if (!finished && !controller.signal.aborted) {
          console.warn("Research status polling failed:", err);
        }
      } finally {
        if (!finished && !terminalStatus && !controller.signal.aborted) {
          pollTimer = window.setTimeout(pollStatus, 2000);
        }
      }
    }

    try {
      const researchPromise = startResearch({
        ...statusRequest,
        message: cleanText,
      }, controller.signal);

      pollTimer = window.setTimeout(pollStatus, 1000);
      const result = await researchPromise;
      controller.signal.throwIfAborted();

      if (!result.saved || !result.report_id || !result.answer.trim()) {
        throw new Error("Research report could not be saved or is empty.");
      }

      setChats(previous => previous.map(chat =>
        chat.id === sessionId
          ? {
              ...chat,
              messages: [...chat.messages, {
                role: "assistant" as const,
                content: result.answer,
                mode: "deep_research" as const,
              }],
            }
          : chat
      ));
      setGenerationTime((Date.now() - startedAt) / 1000);
    } catch (err) {
      if (backendFailed) {
        setError("Research failed on the server. Please try again.");
      } else if (controller.signal.aborted) {
        setError("Stopped waiting for research. The server may still be processing your report.");
      } else {
        const message = err instanceof Error ? err.message : "Unable to complete research.";
        setError(`${message} The server may still be processing the request.`);
      }
    } finally {
      finished = true;
      window.clearInterval(elapsedTimer);
      if (pollTimer !== undefined) window.clearTimeout(pollTimer);
      controller.abort();
      if (abortRef.current === controller) abortRef.current = null;
      setResearchRun(null);
      setLoading(false);
    }
  }

  // Independent image jobs. Only updates the assistant message with the matching turn ID.
  const updateImageJob = useCallback((sessionId: string, turnId: string, update: ImageUpdate) => {
    setChats(previous => previous.map(chat => chat.id === sessionId ? {
      ...chat,
      messages: chat.messages.map(m => {
        if (m.role !== "assistant" || m.turnId !== turnId) return m;
        if (m.image && isImageJobFinished(m.image.status)) return m;
        return { ...m, image: update.image ?? m.image, imageTracking: update.imageTracking };
      })
    } : chat));
  }, []);

  function retryImageCheck(sessionId: string, turnId: string, tracking: ImageTracking) {
    updateImageJob(sessionId, turnId, {imageTracking: {...tracking, state: "discover", startedAt: Date.now(), note: undefined}});
  }

  function reuseImageRequest(text: string) {
    if (loading || abortRef.current || !text.trim()) return;
    setMode("image_studio");
    setImageStyle("Auto");
    setInput(text);
    setError("");
    window.requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(".nexus-composer-form textarea")?.focus());
  }

  async function runImageStudio(text: string) {
    const clean = text.trim();
    if (!clean || loading || abortRef.current) return;
    const prompt = imageStyle === "Auto" ? clean : `${clean}\nVisual style: ${imageStyle}.`;
    if (prompt.length > 8000) { setError("Image prompt must be 8,000 characters or fewer."); return; }
    const sessionId = activeChat.id, turnId = crypto.randomUUID(), startedAt = Date.now();
    const tracking: ImageTracking = {state:"discover",startedAt,expectJob:true,prompt};
    followScroll.current = true;
    setError(""); setInput(""); setGenerationTime(null);
    setChats(previous => previous.map(chat => chat.id === sessionId ? {
      ...chat,
      title: chat.messages.length ? chat.title : clean.slice(0,40),
      messages: [...chat.messages,
        {role:"user",content:clean,mode:"image_studio",turnId},
        {role:"assistant",content:"",mode:"image_studio",turnId,imagePrompt:prompt,imageTracking:tracking},
      ]
    } : chat));
    // No global loading lock. Polling and submission are separate from chat streaming.
    try {
      const image = await generateImage({user_id:userId,session_id:sessionId,turn_id:turnId,prompt,size:"1024x1024"},AbortSignal.timeout(90_000));
      updateImageJob(sessionId,turnId,{image,imageTracking:isImageJobFinished(image.status)?undefined:{...tracking,state:"pending"}});
    } catch {
      // A network error may happen after acceptance. Do not submit again automatically.
      // The tracker continues checking the original turn for up to two minutes.
    }
  }

  // ======================================
  // SEND MESSAGE
  // ======================================

  async function handleSend(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!canSend || !input.trim() || abortRef.current) return;
    if (mode === "image_studio") {
      await runImageStudio(input);
    } else if (mode === "deep_research") {
      await runDeepResearch(input);
    } else {
      await runGeneration(input);
    }
  }

  // ======================================
  // REGENERATE RESPONSE
  // ======================================

  async function handleRegenerate(
    index: number
  ) {
    if (loading || abortRef.current) return;

    if (
      messages[index]?.role !== "assistant" ||
      messages[index]?.mode === "deep_research" || messages[index]?.mode === "image_studio"
    ) {
      return;
    }

    let userIndex = index - 1;

    while (
      userIndex >= 0 &&
      messages[userIndex].role !== "user"
    ) {
      userIndex--;
    }

    if (userIndex < 0) {
      setError(
        "Original question not found."
      );

      return;
    }

    if (messages[userIndex].mode === "deep_research" || messages[userIndex].mode === "image_studio") {
      setError("Use Create variation for images. Research regeneration is not available yet.");
      return;
    }

    const originalQuestion =
      messages[userIndex].content;

    const history = messages.slice(
      0,
      userIndex
    );

    await runGeneration(
      originalQuestion,

      history,

      `${activeChat.title} (Regenerated)`
    );
  }

  // ======================================
  // EDIT USER MESSAGE
  // ======================================

  async function handleEdit(index: number) {
    if (loading || abortRef.current) return;

    const originalMessage = messages[index];

    if (originalMessage?.role !== "user" || originalMessage.mode === "deep_research" || originalMessage.mode === "image_studio") {
      return;
    }

    const edited = window.prompt(
      "Edit your message",
      originalMessage.content
    );

    if (
      !edited?.trim() ||
      edited.trim() ===
        originalMessage.content.trim()
    ) {
      return;
    }

    const history = messages.slice(
      0,
      index
    );

    await runGeneration(
      edited.trim(),

      history,

      `${edited.trim().slice(0, 35)} (Edited)`
    );
  }

  // ======================================
  // USER INTERFACE
  // ======================================

  return (
    <div className="app">
      {chats.flatMap(chat => chat.messages.map((m, index) => m.role === "assistant" && m.turnId && m.imageTracking && m.imageTracking.state !== "paused" ? (
        <ImageJobTracker key={`${chat.id}-${m.turnId}-${index}`} userId={userId} sessionId={chat.id} turnId={m.turnId} tracking={m.imageTracking} onUpdate={updateImageJob}/>
      ) : null))}

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <Orbit size={28} />
          Nexus AI
        </div>

        <button
          className="new-chat"
          onClick={newChat}
          disabled={loading}
        >
          <Plus size={18} />
          New chat
        </button>

        <div className="chat-history">

          <div className="history-heading">
            Recent chats
          </div>

          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`history-item ${
                chat.id === activeId
                  ? "active"
                  : ""
              }`}
            >
              <button
                className="history-select"
                disabled={loading}
                onClick={() =>
                  selectChat(chat.id)
                }
              >
                <MessageSquare size={16} />

                <span>{chat.title}</span>
              </button>

              <button
                type="button"
                className="icon-button"
                title="Rename chat"
                disabled={loading}
                onClick={() =>
                  renameChat(chat)
                }
              >
                <Pencil size={13} />
              </button>

              <button
                type="button"
                className="icon-button delete-button"
                title="Remove local chat"
                disabled={loading}
                onClick={() =>
                  deleteChat(chat.id)
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <Brain size={18} />
          Personal memory
        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main">

        {/* HEADER */}

        <header className="header">

          <strong>Nexus AI</strong>

          {mode === "deep_research" ? (
            <div className="nexus-research-model">
              <Globe size={16} />
              <span>Qwen3.8 Omni Flash · Research</span>
            </div>
          ) : (
          <ModelSelector
            models={models}
            selected={selectedModel}
            onSelect={selectModel}
            onRefresh={() =>
              void refreshModels()
            }
            loading={modelsLoading}
            disabled={loading}
            error={modelsError}
          />
          )}

        </header>

        {/* CONVERSATION */}

        <section
          className="messages"
          ref={messagesRef}
          onScroll={handleMessageScroll}
        >

          {/* WELCOME SCREEN */}

          {!messages.length && !loading && (
            <div className="welcome">

              <Orbit size={64} />

              <h1>
                {mode === "deep_research"
                  ? "What would you like to research?"
                  : "What would you like to explore?"}
              </h1>

              <p>
                Think deeply. Research confidently.
              </p>

              <p
                style={{
                  color: "#78885f",
                  fontSize: 13,
                }}
              >
                {mode === "deep_research"
                  ? "Multi-round research with cited sources"
                  : modelsLoading && !models.length
                  ? "Discovering AI models..."
                  : `${models.length} free AI models available`}
              </p>

              <div className="features">

                <button
                  onClick={() => {
                    setMode("chat");
                    setInput("Search the internet for AI news.");
                  }}
                >
                  <Globe size={20} />
                  Research the web
                </button>

                <button
                  onClick={() => {
                    setMode("chat");
                    setInput("What do you remember about me?");
                  }}
                >
                  <Brain size={20} />
                  Recall memory
                </button>

                <button onClick={() => {
                  setMode("deep_research");
                  setInput("");
                }}>
                  <Globe size={20} />
                  Deep Research
                </button>

              </div>

            </div>
          )}

          {/* SAVED MESSAGES */}

          {messages.map((message, index) => (
            <div
              key={`${activeChat.id}-${index}`}
              className={`message ${message.role}`}
            >

              {message.role ===
                "assistant" && (
                <div className="assistant-label">
                  {message.mode === "deep_research"
                    ? <Globe size={20} />
                    : <Orbit size={20} />}
                  {message.mode === "deep_research" ? "Nexus AI · Deep Research" : "Nexus AI"}
                </div>
              )}

              {/* NEW MARKDOWN RENDERER */}

              {message.role === "assistant" ? (
                message.content ? <MarkdownMessage content={message.content}/> : null
              ) : (
                <div
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  }}
                >
                  {message.content}
                </div>
              )}

              {message.role === "assistant" && message.turnId && (message.image || message.imageTracking) && (
                <ImageMessage image={message.image} tracking={message.imageTracking}
                  requestText={message.imagePrompt ?? messages.find(m => m.role === "user" && m.turnId === message.turnId)?.content ?? ""}
                  onCheck={() => { if (message.turnId && message.imageTracking) retryImageCheck(activeChat.id,message.turnId,message.imageTracking); }}
                  onReuse={() => reuseImageRequest(message.imagePrompt ?? messages.find(m => m.role === "user" && m.turnId === message.turnId)?.content ?? "")}/>
              )}

              {/* USER MESSAGE ACTIONS */}

              {message.role === "user" && (
                <div className="user-message-actions">

                  <button
                    type="button"
                    className="icon-button"
                    title="Edit message"
                    aria-label="Edit message"
                    disabled={!canSendChat || message.mode === "deep_research" || message.mode === "image_studio"}
                    onClick={() =>
                      void handleEdit(index)
                    }
                  >
                    <Pencil size={14} />
                  </button>

                </div>
              )}

              {/* ASSISTANT RESPONSE ACTIONS */}

              {message.role === "assistant" && message.content && (
                <div className="response-actions">

                  {/* COPY */}

                  <button
                    type="button"
                    className="icon-button"
                    title="Copy response"
                    aria-label="Copy response"
                    onClick={() =>
                      void copyResponse(
                        message.content,
                        index
                      )
                    }
                  >
                    {copiedIndex === index ? (
                      <Check
                        size={16}
                        color="#4ade80"
                      />
                    ) : (
                      <Copy size={16} />
                    )}
                  </button>

                  {/* REGENERATE */}

                  <button
                    type="button"
                    className="icon-button"
                    title="Regenerate response"
                    aria-label="Regenerate response"
                    disabled={!canSendChat || message.mode === "deep_research" || message.mode === "image_studio"}
                    onClick={() =>
                      void handleRegenerate(
                        index
                      )
                    }
                  >
                    <RefreshCw size={16} />
                  </button>

                  {/* DOWNLOAD MARKDOWN */}

                  <button
                    type="button"
                    className="icon-button"
                    title="Download Markdown"
                    aria-label="Download Markdown"
                    onClick={() =>
                      handleDownload(
                        message.content,
                        "md"
                      )
                    }
                  >
                    <Download size={16} />
                  </button>

                  {/* DOWNLOAD TXT */}

                  <button
                    type="button"
                    className="icon-button"
                    title="Download text"
                    aria-label="Download text"
                    onClick={() =>
                      handleDownload(
                        message.content,
                        "txt"
                      )
                    }
                  >
                    <FileText size={16} />
                  </button>

                </div>
              )}

            </div>
          ))}

          {/* LIVE RESEARCH PROGRESS */}
          {loading && researchRun?.sessionId === activeId && (
            <div className="message assistant">
              {researchRun.reportReady ? (
                <div className="research-progress" role="status">
                  Report saved. Receiving the final response...
                </div>
              ) : researchRun.stage ? (
                <ResearchProgress
                  stage={researchRun.stage}
                  elapsedTime={researchRun.elapsedTime}
                  visitedStages={researchRun.visitedStages}
                />
              ) : (
                <div className="research-progress" role="status">
                  Starting research... {researchRun.elapsedTime}s
                </div>
              )}
            </div>
          )}

          {/* LIVE STREAMING RESPONSE */}

          {loading && !researchRun && (
            <div className="message assistant">

              <div className="assistant-label">
                <Orbit size={20} />
                Nexus AI
              </div>

              <div className="generation-status">

                <span className="generation-dot" />

                {streamingText
                  ? "Generating"
                  : "Thinking"}

                <span>·</span>

                {elapsedTime.toFixed(1)}s

              </div>

              {streamingText && (
                <>
                  <MarkdownMessage
                    content={streamingText}
                    streaming={true}
                  />

                  <span className="stream-cursor" />
                </>
              )}

            </div>
          )}

          {/* GENERATION COMPLETED */}

          {!loading &&
            generationTime !== null && (
              <div className="generation-complete">

                <Check size={13} />

                Generated in{" "}
                {generationTime.toFixed(2)}s

              </div>
            )}

          {/* ERRORS */}

          {error && (
            <div className="error">
              {error}
            </div>
          )}

          {mode === "chat" && modelsError && (
            <div className="error">
              {modelsError}
            </div>
          )}

          {!modelsLoading &&
            !canSend &&
            !loading && (
              <div className="model-warning">
                Please select an available AI model.
              </div>
            )}

          <div ref={bottomRef} />

        </section>

        {/* MESSAGE COMPOSER */}

        <div className="composer nx-smart-composer">
          {showScrollButton && <div className="nx-jump-wrap"><button type="button" className="nx-jump" onClick={scrollToLatest}><ArrowDown size={15}/> Latest message</button></div>}

          <form className="nexus-composer-form" onSubmit={handleSend}>

            {mode === "image_studio" && <ImageComposer style={imageStyle} onStyle={setImageStyle} onClose={()=>setMode("chat")} onPrompt={setInput} disabled={loading}/>}
            <textarea
              value={input}
              onChange={(event) =>
                setInput(event.target.value)
              }
              placeholder={mode === "image_studio" ? "Describe the image you want to create…" : mode === "deep_research" ? "What would you like to research?" : "Ask Nexus anything..."}
              rows={2}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();

                  if (!loading) {
                    event.currentTarget.form
                      ?.requestSubmit();
                  }
                }
              }}
            />

            <div className="nexus-mode-selector" role="group" aria-label="Conversation mode">
              <button type="button" disabled={loading}
                aria-pressed={mode === "chat"}
                className={`nexus-mode-button ${mode === "chat" ? "selected" : ""}`}
                onClick={() => { setMode("chat"); setError(""); }}>
                <MessageSquare size={14} /> Chat
              </button>
              <button type="button" disabled={loading}
                aria-pressed={mode === "deep_research"}
                className={`nexus-mode-button ${mode === "deep_research" ? "selected" : ""}`}
                onClick={() => { setMode("deep_research"); setError(""); }}>
                <Globe size={14} /> Deep Research
              </button>
              <button type="button" disabled={loading} aria-pressed={mode === "image_studio"} className={`nexus-mode-button ${mode === "image_studio" ? "selected" : ""}`} onClick={()=>{setMode(mode === "image_studio" ? "chat" : "image_studio"); setError("");}}><ImagePlus size={14}/> Create image</button>
            </div>

            {loading ? (
              <button
                type="button"
                className="stop-button"
                title={researchRun ? "Stop waiting (server may continue)" : "Stop receiving response"}
                aria-label={researchRun ? "Stop waiting for research" : "Stop generating"}
                onClick={stopGeneration}
              >
                <Square
                  size={17}
                  fill="currentColor"
                />
              </button>
            ) : (
              <button
                type="submit"
                disabled={
                  !input.trim() || !canSend
                }
                aria-label="Send message"
              >
                <ArrowUp size={22} />
              </button>
            )}

          </form>

          <small>
            Nexus AI can make mistakes.
            Verify important information.
          </small>

        </div>

      </main>

    </div>
  );
}