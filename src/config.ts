import cds = require("@sap/cds");

export type AuthMode = "inherit" | "none";

export interface FrameworkConfig {
  path?: string;
  url?: string;
  strictVersion: boolean;
}

export interface HtmlConfig {
  allowUnsafe: boolean;
}

export interface CompanionConfig {
  enabled: boolean;
  basePath: string;
  workarea: string;
  contentDir: string;
  auth: AuthMode;
  framework: FrameworkConfig;
  html: HtmlConfig;
  /** Resolved absolute path to YAML/JSON content */
  resolvedContentDir: string;
  /** Resolved absolute path to sap.dfa.help root, if local */
  resolvedFrameworkPath?: string;
}

const DEFAULTS = {
  enabled: false,
  basePath: "/$companion",
  workarea: "default",
  contentDir: "companion",
  auth: "inherit" as AuthMode,
  framework: { strictVersion: false },
  html: { allowUnsafe: false },
};

const WORKAREA_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function normalizeBasePath(basePath: string): string {
  const trimmed = basePath.trim().replace(/\/+$/, "") || "/$companion";
  if (!trimmed.startsWith("/"))
    throw new Error(`companion.basePath must be absolute: ${basePath}`);
  if (trimmed.includes(".."))
    throw new Error(`companion.basePath must not contain '..': ${basePath}`);
  return trimmed;
}

function resolveFromRoot(pathValue: string): string {
  const path = require("path") as typeof import("path");
  return path.isAbsolute(pathValue)
    ? pathValue
    : path.join(cds.root, pathValue);
}

export function resolveFrameworkPathCandidates(
  framework: FrameworkConfig,
): string[] {
  const path = require("path") as typeof import("path");
  const candidates: string[] = [];
  const envFramework = process.env.CAP_COMPANION_FRAMEWORK_PATH?.trim();
  if (envFramework) candidates.push(envFramework);
  if (framework.path) candidates.push(resolveFromRoot(framework.path));
  candidates.push(
    path.join(cds.root, "gen", "companion", "framework"),
    path.join(cds.root, ".framework-runtime"),
  );
  return candidates;
}

export function resolveConfiguredFrameworkPath(
  framework: FrameworkConfig,
): string | undefined {
  const path = require("path") as typeof import("path");
  const fs = require("fs") as typeof import("fs");
  for (const candidate of resolveFrameworkPathCandidates(framework)) {
    if (fs.existsSync(path.join(candidate, "library.js"))) return candidate;
  }
  return undefined;
}

export function getConfig(): CompanionConfig {
  const raw = ((cds.env as Record<string, unknown>).companion ??
    {}) as Partial<CompanionConfig>;
  const basePath = normalizeBasePath(String(raw.basePath ?? DEFAULTS.basePath));
  const workarea = String(raw.workarea ?? DEFAULTS.workarea);
  if (!WORKAREA_RE.test(workarea)) {
    throw new Error(
      `companion.workarea must match ${WORKAREA_RE}: ${workarea}`,
    );
  }

  const contentDir = String(raw.contentDir ?? DEFAULTS.contentDir);
  const framework = { ...DEFAULTS.framework, ...(raw.framework ?? {}) };
  const html = { ...DEFAULTS.html, ...(raw.html ?? {}) };

  let resolvedFrameworkPath = resolveConfiguredFrameworkPath(framework);

  return {
    enabled: raw.enabled ?? DEFAULTS.enabled,
    basePath,
    workarea,
    contentDir,
    auth: (raw.auth ?? DEFAULTS.auth) as AuthMode,
    framework,
    html,
    resolvedContentDir: resolveFromRoot(contentDir),
    resolvedFrameworkPath,
  };
}
