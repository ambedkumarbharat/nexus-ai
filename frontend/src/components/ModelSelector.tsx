import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, RefreshCw, Search } from "lucide-react";
import type { AIModel } from "../services/chatService";
import "./ModelSelector.css";

interface ModelSelectorProps {
  models: AIModel[];
  selected: string;
  onSelect: (model: string) => void;
  onRefresh: () => void;
  loading?: boolean;
  disabled?: boolean;
  error?: string;
}

function displayName(model: AIModel): string {
  return (model.name || model.id)
    .replace(/\s*\(free\)\s*$/i, "")
    .replace(/:free$/i, "");
}

function formatContext(length: number | null): string {
  if (length === null || !Number.isFinite(length) || length <= 0) {
    return "Context not listed";
  }
  const formatted = (value: number) => Number(value.toFixed(1)).toString();
  if (length >= 1_000_000) return `${formatted(length / 1_000_000)}M context`;
  if (length >= 1_000) return `${formatted(length / 1_000)}K context`;
  return `${length} tokens context`;
}

export default function ModelSelector({
  models, selected, onSelect, onRefresh,
  loading = false, disabled = false, error = "",
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const visible = open && !disabled;

  const available = models.filter(model => model.free && model.supports_tools);
  const current = available.find(model => model.id === selected);
  const search = query.trim().toLowerCase();
  const filtered = available
    .filter(model => `${displayName(model)} ${model.id} ${model.vendor}`.toLowerCase().includes(search))
    .sort((a, b) => Number(b.id === selected) - Number(a.id === selected) ||
      displayName(a).localeCompare(displayName(b)));

  useEffect(() => {
    if (!visible) return;
    searchRef.current?.focus();
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [visible]);

  return (
    <div className="nms" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="nms-trigger"
        aria-expanded={visible}
        aria-controls={visible ? panelId : undefined}
        disabled={disabled}
        title={current ? displayName(current) : "Select an available model"}
        onClick={() => {
          setQuery("");
          setOpen(!visible);
        }}
      >
        <span className="nms-trigger-label">
          {current ? displayName(current) : loading ? "Loading models..." : "Select model"}
        </span>
        <ChevronDown size={15} className={visible ? "nms-chevron nms-up" : "nms-chevron"} />
      </button>

      {visible && (
        <div className="nms-popup" id={panelId} aria-label="Available free AI models">
          <div className="nms-top">
            <div className="nms-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search models..."
                aria-label="Search models"
              />
            </div>
            <button type="button" className="nms-refresh" title="Refresh models"
              aria-label="Refresh models" disabled={loading} onClick={onRefresh}>
              <RefreshCw size={15} className={loading ? "nms-spin" : undefined} />
            </button>
          </div>

          {error && <p className="nms-error" role="status">{error}</p>}

          <div className="nms-scroll">
            {filtered.map(model => (
              <button
                type="button"
                key={model.id}
                className={`nms-option${model.id === selected ? " nms-selected" : ""}`}
                aria-pressed={model.id === selected}
                title={displayName(model)}
                onClick={() => {
                  onSelect(model.id);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="nms-description">
                  <span className="nms-name">{displayName(model)}</span>
                  <span className="nms-context">{formatContext(model.context_length)}</span>
                </span>
                <span className="nms-free">Free</span>
                {model.id === selected && <Check size={15} className="nms-check" aria-hidden="true" />}
              </button>
            ))}
            {!filtered.length && (
              <p className="nms-empty">{loading ? "Loading models..." : "No matching free models"}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
