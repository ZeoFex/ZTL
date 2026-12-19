import { Fragment, type ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import type { Block, Inline } from "@/lib/library-markdown";

function renderInline(nodes: Inline[], keyPrefix = "i"): ReactNode {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === "text") return <Fragment key={key}>{node.text}</Fragment>;
    if (node.type === "bold") return <strong key={key} className="font-semibold text-slate-900">{renderInline(node.children, key)}</strong>;
    if (node.type === "italic") return <em key={key}>{renderInline(node.children, key)}</em>;
    return (
      <a key={key} href={node.href} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline underline-offset-2">
        {renderInline(node.children, key)}
      </a>
    );
  });
}

/** Renders a parsed library chapter. Text only: books never inject HTML. */
export function LibraryMarkdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4 text-[15px] leading-7 text-slate-700 sm:text-base">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 3 ? (
              <h3 key={index} id={block.id} className="scroll-mt-24 pt-4 text-lg font-bold text-slate-900 sm:text-xl">
                {renderInline(block.text)}
              </h3>
            ) : (
              <h4 key={index} id={block.id} className="scroll-mt-24 pt-2 text-base font-semibold text-slate-900">
                {renderInline(block.text)}
              </h4>
            );
          case "paragraph":
            return <p key={index}>{renderInline(block.text)}</p>;
          case "tip":
            return (
              <div key={index} className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-slate-800">
                <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-sky-600" aria-hidden />
                <p>{renderInline(block.text)}</p>
              </div>
            );
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag key={index} className={block.ordered ? "list-decimal space-y-1.5 pl-6" : "list-disc space-y-1.5 pl-6 marker:text-sky-600"}>
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item, `${index}-${i}`)}</li>
                ))}
              </Tag>
            );
          }
          case "checklist":
            return (
              <ul key={index} className="space-y-1.5">
                {block.items.map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-1.5 inline-block h-3.5 w-3.5 shrink-0 rounded border border-slate-400" />
                    <span>{renderInline(item, `${index}-${i}`)}</span>
                  </li>
                ))}
              </ul>
            );
          case "table":
            return (
              <div key={index} className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[480px] border-collapse text-sm">
                  <thead className="bg-slate-50 text-left text-slate-900">
                    <tr>
                      {block.header.map((cell, i) => (
                        <th key={i} className="border-b border-slate-200 px-3 py-2 font-semibold">
                          {renderInline(cell, `${index}-h${i}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r} className="align-top odd:bg-white even:bg-slate-50/50">
                        {row.map((cell, c) => (
                          <td key={c} className="border-b border-slate-100 px-3 py-2">
                            {renderInline(cell, `${index}-${r}-${c}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
