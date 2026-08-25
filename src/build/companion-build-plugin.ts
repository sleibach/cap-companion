import fs from "fs";
import path from "path";
import cds = require("@sap/cds");
import { getConfig } from "../config";

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

export function registerCompanionBuild(build: {
  register: (name: string, plugin: unknown) => void;
}): void {
  build.register("companion", {
    hasTask: () => {
      const config = getConfig();
      if (!config.enabled) return false;
      const hasContent = fs.existsSync(config.resolvedContentDir);
      const hasFramework =
        !!config.resolvedFrameworkPath &&
        fs.existsSync(config.resolvedFrameworkPath);
      return hasContent || hasFramework;
    },
    build: async (ctx: { build: { root: string } }) => {
      const config = getConfig();
      const outRoot = path.join(ctx.build.root, "gen", "companion");
      if (fs.existsSync(config.resolvedContentDir)) {
        copyDir(config.resolvedContentDir, path.join(outRoot, "content"));
      }
      if (
        config.resolvedFrameworkPath &&
        fs.existsSync(config.resolvedFrameworkPath)
      ) {
        copyDir(config.resolvedFrameworkPath, path.join(outRoot, "framework"));
      }
      cds
        .log("companion")
        .info("companion build copied content/framework to", outRoot);
    },
  });
}
