import fs from "fs";
import path from "path";

export const SUPPORTED_HELP4_VERSION = "4.0.28";

export interface FrameworkResolution {
  root: string;
  version: string;
  source: "env" | "path" | "generated";
}

interface RequiredAsset {
  relative: string;
  label: string;
}

const CORE_ASSETS: RequiredAsset[] = [
  { relative: "library.js", label: "library.js" },
  { relative: "utils/adapters/fiori/Component.js", label: "Fiori adapter" },
  { relative: "wpb/Help4.js", label: "wpb/Help4.js" },
];

function hasThemeAssets(root: string): boolean {
  const themes = path.join(root, "wpb/themes");
  if (fs.existsSync(themes)) return true;
  const less = path.join(root, "wpb/less");
  if (!fs.existsSync(less)) return false;
  return fs.readdirSync(less).some((f) => f.endsWith(".css"));
}

function readVersion(root: string): string {
  const libPath = path.join(root, "library.js");
  const content = fs.readFileSync(libPath, "utf8");
  const match =
    content.match(/version:\s*["']([^"']+)["']/) ??
    content.match(/version:\s*([0-9.]+)/);
  return match?.[1] ?? "unknown";
}

export function validateFrameworkRoot(
  root: string,
  strictVersion: boolean,
): FrameworkResolution {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`companion framework path does not exist: ${root}`);
  }
  const missing = CORE_ASSETS.filter(
    (a) => !fs.existsSync(path.join(root, a.relative)),
  ).map((a) => a.label);
  if (missing.length) {
    throw new Error(
      `companion framework incomplete — missing: ${missing.join(", ")}`,
    );
  }
  const optionalMissing: string[] = [];
  if (!hasThemeAssets(root)) optionalMissing.push("theme CSS");
  if (!fs.existsSync(path.join(root, "wpb/i18n")))
    optionalMissing.push("wpb/i18n");
  if (!fs.existsSync(path.join(root, "wpb/files")))
    optionalMissing.push("wpb/files");
  if (strictVersion && optionalMissing.length) {
    throw new Error(
      `companion framework incomplete — missing: ${optionalMissing.join(", ")}`,
    );
  }
  const version = readVersion(root);
  if (strictVersion && version !== SUPPORTED_HELP4_VERSION) {
    throw new Error(
      `companion framework version ${version} !== ${SUPPORTED_HELP4_VERSION}`,
    );
  }
  return { root, version, source: "path" };
}

export function resolveGeneratedFramework(cdsRoot: string): string | undefined {
  const generated = path.join(cdsRoot, "gen", "companion", "framework");
  if (fs.existsSync(path.join(generated, "library.js"))) return generated;
  return undefined;
}
