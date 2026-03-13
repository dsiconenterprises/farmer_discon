import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type MarkdownProps = {
  children: string;
  className?: string;
};

export function Markdown({ children, className }: MarkdownProps) {
  return (
    <div
      className={(
        'markdown-body text-sm leading-relaxed break-words space-y-1.5 ' +
        (className ?? '')
      ).trim()}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...props }) => (
            <h1 className="mt-1 text-xl font-semibold" {...props} />
        ),
          h2: ({ node, ...props }) => (
            <h2 className="mt-1 text-lg font-semibold" {...props} />
        ),
          h3: ({ node, ...props }) => (
            <h3 className="mt-1 text-base font-semibold" {...props} />
        ),
          p: ({ node, ...props }) => <p className="text-[0.95rem] leading-[1.45]" {...props} />,
        ul: ({ node, ...props }) => (
            <ul className="list-disc pl-5 space-y-0.5" {...props} />
        ),
        ol: ({ node, ...props }) => (
            <ol className="list-decimal pl-5 space-y-0.5" {...props} />
        ),
          li: ({ node, ...props }) => <li className="leading-6" {...props} />,
        a: ({ node, ...props }) => (
          <a
            className="underline underline-offset-2 hover:opacity-90"
            target="_blank"
            rel="noopener noreferrer"
            {...props}
          />
        ),
        blockquote: ({ node, ...props }) => (
          <blockquote className="border-l-4 border-border pl-3 italic opacity-90" {...props} />
        ),
        hr: ({ node, ...props }) => (
            <hr className="my-2 border-border" {...props} />
        ),
          pre: ({ node, ...props }) => (
            <pre className="custom-scrollbar overflow-x-auto rounded-xl bg-muted p-2 text-[0.85em]" {...props} />
          ),
          code({ className, children, ...props }) {
            const content = String(children || '');
            const isBlock = typeof className === 'string' && className.includes('language-');
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {content}
                </code>
              );
            }
            return (
              <code className="rounded bg-muted px-1 py-0.5 text-[0.85em]" {...props}>
                {content}
              </code>
            );
          },
        img: ({ node, ...props }) => (
          <img className="max-h-[360px] w-auto rounded-lg" {...props} />
        ),
        table: ({ node, ...props }) => (
          <div className="my-2 overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-left text-sm" {...props} />
          </div>
        ),
        thead: ({ node, ...props }) => (
          <thead className="bg-primary text-primary-foreground" {...props} />
        ),
        tbody: ({ node, ...props }) => (
          <tbody className="divide-y divide-border" {...props} />
        ),
        tr: ({ node, ...props }) => (
          <tr className="border-b border-border last:border-0" {...props} />
        ),
        th: ({ node, ...props }) => (
          <th className="border-r border-border px-3 py-2 font-semibold text-left last:border-0" {...props} />
        ),
        td: ({ node, ...props }) => (
          <td className="border-r border-border px-3 py-2 align-top last:border-0 break-words" {...props} />
        ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}


