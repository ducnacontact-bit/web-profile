import type { ReactNode } from "react";
import { getBlogHtml, isHtmlBlogContent, sanitizeBlogHtml } from "@/lib/blog-html";

function safeUrl(raw: string, image = false): string | null {
  const url = raw.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (image && /^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(url)) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return url;
    if (!image && parsed.protocol === "mailto:") return url;
  } catch {
    return null;
  }
  return null;
}

function inline(text: string): ReactNode[] {
  const pattern = /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\+\+[^+]+\+\+|==[^=]+==|`[^`]+`|\*[^*]+\*)/g;
  const result: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text))) {
    if (match.index > last) result.push(text.slice(last, match.index));
    const token = match[0];
    const key = match.index;

    if (token.startsWith("![")) {
      const parts = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(token);
      const src = parts && safeUrl(parts[2], true);
      result.push(src ? <img key={key} src={src} alt={parts?.[1] || ""} className="my-5 max-h-[520px] w-full rounded-xl object-contain" /> : token);
    } else if (token.startsWith("[")) {
      const parts = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = parts && safeUrl(parts[2]);
      result.push(href ? <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-amber-700 hover:text-amber-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 dark:text-[#ffb400]">{parts?.[1]}</a> : token);
    } else if (token.startsWith("**")) {
      result.push(<strong key={key} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("~~")) {
      result.push(<del key={key}>{token.slice(2, -2)}</del>);
    } else if (token.startsWith("++")) {
      result.push(<u key={key} className="underline-offset-2">{token.slice(2, -2)}</u>);
    } else if (token.startsWith("==")) {
      result.push(<mark key={key} className="rounded bg-amber-200 px-0.5 text-neutral-900 dark:bg-amber-500/50 dark:text-white">{token.slice(2, -2)}</mark>);
    } else if (token.startsWith("*")) {
      result.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      result.push(<code key={key} className="rounded bg-neutral-200 px-1.5 py-0.5 text-[0.9em] dark:bg-neutral-800">{token.slice(1, -1)}</code>);
    }
    last = pattern.lastIndex;
  }

  if (last < text.length) result.push(text.slice(last));
  return result;
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length || !lines[index].trim().startsWith("|")) return false;
  const headers = tableCells(lines[index]);
  const separators = tableCells(lines[index + 1]);
  return headers.length > 1 && headers.length === separators.length && separators.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export default function BlogContent({ content }: { content: string }) {
  if (isHtmlBlogContent(content)) {
    return <div className="blog-rich-content break-words text-sm text-neutral-800 dark:text-neutral-200 sm:text-base" dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(getBlogHtml(content)) }} />;
  }

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index++;
      continue;
    }

    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        code.push(lines[index++]);
      }
      if (index < lines.length) index++;
      blocks.push(<pre key={blocks.length} className="my-6 overflow-x-auto rounded-xl bg-neutral-900 p-5 text-sm leading-6 text-neutral-100"><code data-language={language}>{code.join("\n")}</code></pre>);
      continue;
    }

    if (isTableStart(lines, index)) {
      const headers = tableCells(lines[index]);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(tableCells(lines[index++]));
      }
      blocks.push(
        <div key={blocks.length} className="my-6 overflow-x-auto rounded-lg border border-neutral-300 dark:border-neutral-700">
          <table className="w-full min-w-[400px] border-collapse text-left text-sm">
            <thead className="bg-neutral-200 dark:bg-neutral-800"><tr>{headers.map((cell, cellIndex) => <th key={cellIndex} scope="col" className="border-b border-neutral-300 px-4 py-3 font-semibold dark:border-neutral-700">{inline(cell)}</th>)}</tr></thead>
            <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className="border-t border-neutral-200 dark:border-neutral-800">{headers.map((_, cellIndex) => <td key={cellIndex} className="px-4 py-3 align-top">{inline(row[cellIndex] || "")}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const text = inline(heading[2]);
      const className = "mt-8 mb-3 font-bold leading-tight";
      if (heading[1].length === 1) blocks.push(<h2 key={blocks.length} className={`${className} text-2xl sm:text-3xl`}>{text}</h2>);
      else if (heading[1].length === 2) blocks.push(<h3 key={blocks.length} className={`${className} text-xl sm:text-2xl`}>{text}</h3>);
      else blocks.push(<h4 key={blocks.length} className={`${className} text-lg sm:text-xl`}>{text}</h4>);
      index++;
      continue;
    }

    if (/^---+$/.test(line)) {
      blocks.push(<hr key={blocks.length} className="my-8 border-neutral-300 dark:border-neutral-700" />);
      index++;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quote.push(lines[index++].trim().replace(/^>\s?/, ""));
      }
      blocks.push(<blockquote key={blocks.length} className="my-6 border-l-4 border-amber-500 pl-5 italic text-neutral-600 dark:text-neutral-400">{inline(quote.join(" "))}</blockquote>);
      continue;
    }

    const unordered = /^[-*]\s+/.test(line);
    const ordered = /^\d+\.\s+/.test(line);
    if (unordered || ordered) {
      const items: ReactNode[] = [];
      const marker = unordered ? /^[-*]\s+/ : /^\d+\.\s+/;
      while (index < lines.length && marker.test(lines[index].trim())) {
        items.push(<li key={items.length}>{inline(lines[index++].trim().replace(marker, ""))}</li>);
      }
      const listClass = "my-5 space-y-2 pl-6 marker:text-amber-600 dark:marker:text-[#ffb400]";
      blocks.push(unordered ? <ul key={blocks.length} className={`${listClass} list-disc`}>{items}</ul> : <ol key={blocks.length} className={`${listClass} list-decimal`}>{items}</ol>);
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isTableStart(lines, index) && !/^(#{1,3}\s|```|>\s?|[-*]\s|\d+\.\s|---+$)/.test(lines[index].trim())) {
      paragraph.push(lines[index++].trim());
    }
    if (paragraph.length) {
      blocks.push(<p key={blocks.length} className="my-4 whitespace-pre-line leading-8">{inline(paragraph.join("\n"))}</p>);
    } else {
      blocks.push(<p key={blocks.length} className="my-4">{inline(lines[index++])}</p>);
    }
  }

  return <div className="break-words text-sm text-neutral-800 dark:text-neutral-200 sm:text-base">{blocks}</div>;
}
