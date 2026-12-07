import {
  useState,
  useRef,
  useEffect,
  Children,
  isValidElement,
} from "react";

import type { ReactNode } from "react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

import { Copy, Check, Code2 } from "lucide-react";

import "highlight.js/styles/github.css";

interface MarkdownMessageProps {
  content: string;
  streaming?: boolean;
}

interface CodeBlockProps {
  children?: ReactNode;
}

function CodeBlock({ children }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);

  const codeElement = Children.toArray(children).find(
    (child) =>
      isValidElement<{ className?: string }>(child) &&
      child.type === "code"
  );

  let language = "text";

  if (
    isValidElement<{ className?: string }>(codeElement)
  ) {
    const className = codeElement.props.className || "";

    const match = className.match(
      /language-([\w+-]+)/
    );

    if (match) {
      language = match[1];
    }
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function copyCode() {
    const code = preRef.current?.textContent ?? "";

    if (!code) return;

    try {
      await navigator.clipboard.writeText(code);

      setCopied(true);
      setCopyError(false);

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }

      timerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <div className="nexus-code-block">
      <div className="code-block-header">
        <div className="code-language">
          <Code2 size={16} />
          <span>{language}</span>
        </div>

        <button
          type="button"
          className="copy-code-button"
          aria-label="Copy code"
          onClick={() => void copyCode()}
        >
          {copied ? (
            <Check size={14} />
          ) : (
            <Copy size={14} />
          )}

          {copied
            ? "Copied"
            : copyError
              ? "Copy failed"
              : "Copy code"}
        </button>
      </div>

      <pre ref={preRef}>
        {children}
      </pre>
    </div>
  );
}

export default function MarkdownMessage({
  content,
  streaming = false,
}: MarkdownMessageProps) {
  return (
    <div className="nexus-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={
          streaming ? [] : [rehypeHighlight]
        }
        components={{
          pre: ({ children }) => {
            return (
              <CodeBlock>
                {children}
              </CodeBlock>
            );
          },

          a: ({ href, children, title }) => {
            return (
              <a
                href={href}
                title={title}
                target="_blank"
                rel="noopener noreferrer"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}