"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { Components } from "react-markdown";

function CodeBlock({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <div className="my-4 min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
      <div className="flex items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-2">
        <span className="text-xs font-medium text-slate-300">
          {language || "code"}
        </span>

        <button
          type="button"
          onClick={copyCode}
          aria-label={copied ? "Code copied" : "Copy code"}
          className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          {copied ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <Copy size={14} aria-hidden="true" />
          )}

          {copied ? "Copied" : "Copy code"}
        </button>
      </div>

      {copyError && (
        <p role="alert" className="px-4 py-2 text-xs text-red-300">
          Unable to copy automatically. Select the code manually.
        </p>
      )}

      <pre
        tabIndex={0}
        aria-label={`${language || "Code"} block`}
        className="overflow-x-auto p-4 text-sm leading-6 text-slate-100"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

const components: Components = {
  h1: ({ children }) => (
    <h2 className="mb-3 mt-6 text-xl font-bold text-foreground">
      {children}
    </h2>
  ),

  h2: ({ children }) => (
    <h3 className="mb-3 mt-5 text-lg font-bold text-foreground">
      {children}
    </h3>
  ),

  h3: ({ children }) => (
    <h4 className="mb-2 mt-4 text-base font-semibold text-foreground">
      {children}
    </h4>
  ),

  h4: ({ children }) => (
    <h5 className="mb-2 mt-4 font-semibold text-foreground">
      {children}
    </h5>
  ),

  h5: ({ children }) => (
    <h6 className="mb-2 mt-3 font-semibold text-foreground">
      {children}
    </h6>
  ),

  h6: ({ children }) => (
    <p className="mb-2 mt-3 font-semibold text-foreground">
      {children}
    </p>
  ),

  p: ({ children }) => (
    <p className="my-3 leading-7">{children}</p>
  ),

  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">
      {children}
    </strong>
  ),

  em: ({ children }) => (
    <em className="italic">{children}</em>
  ),

  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-2 pl-6">
      {children}
    </ul>
  ),

  ol: ({ children, start }) => (
    <ol
      start={start}
      className="my-3 list-decimal space-y-2 pl-6"
    >
      {children}
    </ol>
  ),

  li: ({ children }) => (
    <li className="pl-1 leading-7">{children}</li>
  ),

  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-primary bg-surface px-4 py-2 text-muted">
      {children}
    </blockquote>
  ),

  hr: () => (
    <hr className="my-6 border-border" />
  ),

  a: ({ href, children }) => {
    if (!href || !/^https?:\/\//i.test(href)) {
      return <span>{children}</span>;
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-medium text-primary underline underline-offset-4"
      >
        {children}
      </a>
    );
  },

  img: ({ alt }) => (
    <span className="text-xs italic text-muted">
      [Image omitted{alt ? `: ${alt}` : ""}]
    </span>
  ),

  code: ({ children }) => (
    <code className="wrap-break-word rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  ),

  pre: ({ node, children }) => {
    const codeNode = node?.children[0];

    if (
      codeNode?.type === "element" &&
      codeNode.tagName === "code"
    ) {
      const classNames = codeNode.properties?.className;

      const languageClass = Array.isArray(classNames)
        ? classNames.find(
            (value) =>
              typeof value === "string" &&
              value.startsWith("language-")
          )
        : undefined;

      const language =
        typeof languageClass === "string"
          ? languageClass.replace("language-", "")
          : "";

      const code = codeNode.children
        .map((child) =>
          child.type === "text" ? child.value : ""
        )
        .join("")
        .replace(/\n$/, "");

      return (
        <CodeBlock code={code} language={language} />
      );
    }

    return (
      <pre className="my-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-slate-100">
        {children}
      </pre>
    );
  },

  table: ({ children }) => (
    <div
      role="region"
      aria-label="AI response table"
      tabIndex={0}
      className="my-4 max-w-full overflow-x-auto rounded-xl border border-border"
    >
      <table className="w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  ),

  thead: ({ children }) => (
    <thead className="bg-surface font-semibold">
      {children}
    </thead>
  ),

  tbody: ({ children }) => (
    <tbody className="divide-y divide-border">
      {children}
    </tbody>
  ),

  th: ({ children }) => (
    <th
      scope="col"
      className="border-b border-border px-4 py-3 font-semibold"
    >
      {children}
    </th>
  ),

  td: ({ children }) => (
    <td className="min-w-[100px] px-4 py-3 align-top">
      {children}
    </td>
  ),

  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={Boolean(checked)}
      disabled
      aria-label={checked ? "Completed task" : "Incomplete task"}
      className="mr-2 accent-primary"
    />
  ),
};

export function AIMarkdown({
  content,
}: {
  content: string;
}) {
  return (
    <div className="min-w-0 wrap-break-word text-sm leading-7 [&>:first-child]:mt-0 [&>:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        skipHtml
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
