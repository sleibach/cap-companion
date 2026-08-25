import type { CompanionConfig } from "../config";
import type { CatalogueQuery } from "../sen/sen-types";

const MAX_QUERY_BYTES = 16_384;

export function parseEncodedQuery(originalUrl: string): CatalogueQuery {
  const qIndex = originalUrl.indexOf("?");
  if (qIndex < 0) return {};
  const encoded = originalUrl.slice(qIndex + 1);
  if (!encoded) return {};
  if (Buffer.byteLength(encoded, "utf8") > MAX_QUERY_BYTES) {
    throw new Error("query too large");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(encoded);
  } catch {
    throw new Error("invalid percent-encoding");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    throw new Error("invalid JSON query");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("query must be a JSON object");
  }
  return parsed as CatalogueQuery;
}

export function parseContextId(originalUrl: string): string {
  const query = parseEncodedQuery(originalUrl);
  const id = (query as { id?: string }).id;
  if (!id || typeof id !== "string") throw new Error("missing project id");
  return id;
}

export function isSafeRelativePath(segment: string): boolean {
  if (!segment || segment.includes("..") || segment.includes("\\"))
    return false;
  return /^[a-zA-Z0-9._/-]+$/.test(segment);
}

export function frameworkMountPath(config: CompanionConfig): string {
  return `${config.basePath}/framework`;
}

export function pubBasePath(config: CompanionConfig): string {
  return `${config.basePath}/pub/${config.workarea}`;
}

export function waBasePath(config: CompanionConfig): string {
  return `${config.basePath}/wa/${config.workarea}`;
}
