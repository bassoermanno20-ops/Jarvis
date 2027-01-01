import React, { useRef, useState } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

const CodeBlock: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText((preRef.current?.textContent ?? '').replace(/\n$/, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Copia non riuscita:', error);
    }
  };

  return (
    <div className="my-3 rounded-lg border border-jarvis-blue/30 bg-black/60 overflow-hidden">
      <div className="flex justify-end border-b border-jarvis-blue/20">
        <button
          type="button"
          onClick={() => void copy()}
          className="flex items-center space-x-1 px-3 py-2 text-xs text-jarvis-blue hover:bg-jarvis-blue/20 transition-colors"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copiato' : 'Copia'}</span>
        </button>
      </div>
      <pre ref={preRef} className="overflow-x-auto p-3 text-xs leading-relaxed">{children}</pre>
    </div>
  );
};

const components: Components = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc pl-5 space-y-1">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="my-2 list-decimal pl-5 space-y-1">{children}</ol>,
  h1: ({ children }) => <h2 className="mt-3 mb-1 text-base font-bold text-jarvis-blue">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-3 mb-1 text-base font-bold text-jarvis-blue">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-3 mb-1 font-bold text-jarvis-blue">{children}</h3>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-jarvis-blue underline">{children}</a>
  ),
  code: ({ children, className }) => <code className={`font-mono ${className ?? ''}`}>{children}</code>,
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto"><table className="w-full text-xs border-collapse">{children}</table></div>
  ),
  th: ({ children }) => <th className="border border-jarvis-blue/30 px-2 py-1 text-left text-jarvis-blue">{children}</th>,
  td: ({ children }) => <td className="border border-jarvis-blue/30 px-2 py-1 align-top">{children}</td>,
};

export const MessageContent: React.FC<{ text: string; isUser: boolean }> = ({ text, isUser }) =>
  isUser ? (
    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words select-text">{text}</p>
  ) : (
    <div className="text-sm leading-relaxed break-words select-text">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{text}</ReactMarkdown>
    </div>
  );
