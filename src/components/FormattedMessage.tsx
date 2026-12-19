import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface FormattedMessageProps {
  content: string;
}

export default function FormattedMessage({ content }: FormattedMessageProps) {
  // Split content by code blocks (```code```)
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="formatted-message-content">
      {parts.map((part, index) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          // Extract language and code
          const firstLineEnd = part.indexOf("\n");
          let language = "code";
          let codeText = "";

          if (firstLineEnd !== -1) {
            language = part.slice(3, firstLineEnd).trim() || "code";
            codeText = part.slice(firstLineEnd + 1, -3);
          } else {
            codeText = part.slice(3, -3);
          }

          return (
            <CodeBlock key={index} language={language} code={codeText} />
          );
        }

        // Regular text block: format bold, lists, and line breaks
        return <TextBlock key={index} text={part} />;
      })}
    </div>
  );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="cyber-code-block">
      <div className="cyber-code-header">
        <div className="code-dots">
          <span className="dot red" />
          <span className="dot yellow" />
          <span className="dot green" />
          <span className="code-lang-label">{language}</span>
        </div>
        <button
          className="copy-code-btn"
          onClick={handleCopy}
          title="Copy code snippet"
          type="button"
        >
          {copied ? (
            <>
              <Check size={12} />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="cyber-code-body">
        <code>{code.trim()}</code>
      </pre>
    </div>
  );
}

function TextBlock({ text }: { text: string }) {
  // Split into paragraphs by double newlines or single newlines
  const lines = text.split("\n");

  return (
    <div className="text-paragraph-block">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        // Header ###
        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={idx} className="msg-h4">
              {formatInline(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h3 key={idx} className="msg-h3">
              {formatInline(trimmed.slice(3))}
            </h3>
          );
        }

        // Bullet point
        if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
          return (
            <div key={idx} className="msg-bullet">
              <span className="bullet-cyan-gem">◆</span>
              <span>{formatInline(trimmed.slice(2))}</span>
            </div>
          );
        }

        // Numbered list: e.g. "1. "
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="msg-numbered">
              <span className="num-pill">{numMatch[1]}</span>
              <span>{formatInline(numMatch[2])}</span>
            </div>
          );
        }

        if (!trimmed) {
          return <div key={idx} className="msg-spacer" />;
        }

        return (
          <p key={idx} className="msg-paragraph">
            {formatInline(line)}
          </p>
        );
      })}
    </div>
  );
}

/** Formats **bold** and `inline code` */
function formatInline(str: string): React.ReactNode[] {
  // Match **bold** and `inline code`
  const tokens = str.split(/(\*\*.*?\*\*|`.*?`)/g);

  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return (
        <strong key={i} className="msg-bold">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return (
        <code key={i} className="msg-inline-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    return tok;
  });
}
