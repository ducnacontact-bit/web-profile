import sanitizeHtml from "sanitize-html";

export const BLOG_HTML_PREFIX = "<!-- blog-html -->";

export function isHtmlBlogContent(content: string): boolean {
  return content.trimStart().startsWith(BLOG_HTML_PREFIX) || /^\s*<(?:!doctype|html|p|div|h[1-6]|ul|ol|table|blockquote|figure|span|img|section|article|br|pre)\b/i.test(content);
}

export function getBlogHtml(content: string): string {
  const trimmed = content.trimStart();
  return trimmed.startsWith(BLOG_HTML_PREFIX) ? trimmed.slice(BLOG_HTML_PREFIX.length) : content;
}

export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "h1", "h2", "img", "u", "s", "del", "mark", "span", "div", "section", "article",
      "figure", "figcaption", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "font",
    ],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      "*": ["style", "align", "title"],
      a: ["href", "name", "target", "rel", "title", "style"],
      img: ["src", "alt", "title", "width", "height", "loading", "style"],
      th: ["colspan", "rowspan", "scope", "style"],
      td: ["colspan", "rowspan", "style"],
      font: ["color", "face", "size", "style"],
    },
    allowedStyles: {
      "*": {
        color: [/^(?:#[0-9a-f]{3,8}|rgb\([\d\s,.%]+\)|rgba\([\d\s,.%]+\)|[a-z]+)$/i],
        "background-color": [/^(?:#[0-9a-f]{3,8}|rgb\([\d\s,.%]+\)|rgba\([\d\s,.%]+\)|[a-z]+)$/i],
        "text-align": [/^(?:left|right|center|justify|start|end)$/],
        "font-size": [/^\d+(?:\.\d+)?(?:px|em|rem|%)$/],
        "font-family": [/^[\w\s,'"-]+$/],
        "font-weight": [/^(?:normal|bold|[1-9]00)$/],
        "font-style": [/^(?:normal|italic|oblique)$/],
        "text-decoration": [/^(?:none|underline|line-through)$/],
        "line-height": [/^(?:normal|\d+(?:\.\d+)?(?:px|em|rem|%)?)$/],
        "text-indent": [/^-?\d+(?:\.\d+)?(?:px|em|rem|%)$/],
        "vertical-align": [/^(?:baseline|middle|top|bottom|sub|super)$/],
        width: [/^\d+(?:\.\d+)?(?:px|em|rem|%)$/],
        "max-width": [/^\d+(?:\.\d+)?(?:px|em|rem|%)$/],
        height: [/^\d+(?:\.\d+)?(?:px|em|rem|%)$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    allowProtocolRelative: false,
    transformTags: {
      a: (_tagName, attribs) => ({
        tagName: "a",
        attribs: {
          ...attribs,
          rel: attribs.target === "_blank" ? "noopener noreferrer" : (attribs.rel || ""),
        },
      }),
      img: (_tagName, attribs) => ({
        tagName: "img",
        attribs: {
          ...attribs,
          src: /^data:/i.test(attribs.src || "") && !/^data:image\/(?:png|jpeg|gif|webp|avif);base64,/i.test(attribs.src || "") ? "" : (attribs.src || ""),
          loading: "lazy",
        },
      }),
    },
  });
}

export function sanitizeBlogContent(content: string): string {
  return isHtmlBlogContent(content)
    ? BLOG_HTML_PREFIX + sanitizeBlogHtml(getBlogHtml(content))
    : content;
}

export function hasBlogContent(content: string): boolean {
  if (!isHtmlBlogContent(content)) return Boolean(content.trim());
  const html = sanitizeBlogHtml(getBlogHtml(content));
  const plain = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;|&#160;/gi, "").trim();
  return Boolean(plain || /<img\b[^>]*src=/i.test(html));
}
