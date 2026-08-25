import type { CompanionConfig } from "../config";

const ALLOWED_TAG =
  /^(p|br|strong|em|b|i|ul|ol|li|a|h[1-4]|span|div|img|table|thead|tbody|tr|th|td)$/i;

function isSafeHref(href: string): boolean {
  if (
    href.startsWith("/") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:")
  )
    return true;
  return href.startsWith("http://") && href.includes("localhost");
}

export function sanitizeHtml(html: string, config: CompanionConfig): string {
  if (config.html.allowUnsafe) return html;
  let out = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  out = out.replace(
    /<([a-z0-9]+)([^>]*)>/gi,
    (match, tag: string, attrs: string) => {
      if (!ALLOWED_TAG.test(tag)) return "";
      const safeAttrs = attrs.replace(
        /\s(on\w+|style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,
        "",
      );
      if (tag.toLowerCase() === "a") {
        const hrefMatch = safeAttrs.match(
          /\shref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i,
        );
        const href = hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? "";
        if (href && !isSafeHref(href)) return "";
      }
      if (tag.toLowerCase() === "img") {
        const srcMatch = safeAttrs.match(
          /\ssrc\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i,
        );
        const src = srcMatch?.[2] ?? srcMatch?.[3] ?? srcMatch?.[4] ?? "";
        if (src && !isSafeHref(src) && !src.startsWith("https://")) return "";
      }
      return `<${tag}${safeAttrs}>`;
    },
  );
  return out;
}

export function assertSafeMediaUrl(url: string): void {
  if (url.startsWith("/")) return;
  if (url.startsWith("https://")) return;
  throw new Error(`unsupported media URL scheme: ${url}`);
}
