import cds = require("@sap/cds");
import { getConfig } from "./config";
import { createContentProvider } from "./content/file-content-provider";
import { mountCompanion } from "./http/companion-router";
import {
  validateFrameworkRoot,
  type FrameworkResolution,
} from "./framework/framework-resolver";

const LOG = cds.log("companion");

function resolveFramework(
  config: ReturnType<typeof getConfig>,
): FrameworkResolution | undefined {
  if (config.resolvedFrameworkPath) {
    const path = require("path") as typeof import("path");
    const resolution = validateFrameworkRoot(
      config.resolvedFrameworkPath,
      config.framework.strictVersion,
    );
    if (process.env.CAP_COMPANION_FRAMEWORK_PATH?.trim()) {
      resolution.source = "env";
    } else if (
      config.resolvedFrameworkPath ===
      path.join(cds.root, "gen", "companion", "framework")
    ) {
      resolution.source = "generated";
    } else {
      resolution.source = "path";
    }
    return resolution;
  }
  if (config.framework.url) {
    LOG.warn(
      "companion.framework.url is configured but remote fetch is not implemented in v1",
    );
  }
  return undefined;
}

function resolveContentDir(config: ReturnType<typeof getConfig>): string {
  const path = require("path") as typeof import("path");
  const generated = path.join(cds.root, "gen", "companion", "content");
  const fs = require("fs") as typeof import("fs");
  if (fs.existsSync(generated)) return generated;
  return config.resolvedContentDir;
}

cds.on("bootstrap", (app: import("express").Application) => {
  const config = getConfig();
  if (!config.enabled) return;

  const contentConfig = {
    ...config,
    resolvedContentDir: resolveContentDir(config),
  };
  const provider = createContentProvider(contentConfig);
  let framework: FrameworkResolution | undefined;
  try {
    framework = resolveFramework(config);
  } catch (err) {
    LOG.error((err as Error).message);
    throw err;
  }

  mountCompanion(app, contentConfig, provider, framework);

  provider
    .loadProjects()
    .then((projects) => {
      LOG.info(
        "companion mounted",
        contentConfig.basePath,
        "workarea=",
        contentConfig.workarea,
        "projects=",
        projects.length,
        framework ? `framework=${framework.version}` : "framework=none",
      );
    })
    .catch((err) => LOG.error("companion content load failed", err));
});

try {
  const cdsDk = require("@sap/cds-dk");
  if (cdsDk?.build) {
    const {
      registerCompanionBuild,
    } = require("./build/companion-build-plugin");
    registerCompanionBuild(cdsDk.build);
  }
  if (cdsDk?.add?.register) {
    cdsDk.add.register("companion", require("./cli/add"));
  }
} catch {
  // optional peer — build/add hooks skipped outside cds-dk
}
