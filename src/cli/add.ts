import cds = require("@sap/cds");
import fs from "fs";
import path from "path";

// cds.add.Plugin lives in @sap/cds-dk
const Plugin = require("@sap/cds-dk/lib/init/plugin") as {
  new (): { run(): Promise<void> };
};

const FE_TEMPLATE_MARKERS = [
  "sap.fe.templates.ListReport",
  "sap.fe.templates.ObjectPage",
];

const LR_CONTROLLER = "sap.fe.templates.ListReport.ListReportController";
const OP_CONTROLLER = "sap.fe.templates.ObjectPage.ObjectPageController";
const HELP_ANCHOR = "cap.companion.ui.HelpAnchor";
const ATTACH_SNIPPET =
  'sap.ui.require(["cap/companion/ui/HelpAnchor"], function (HelpAnchor) { HelpAnchor.attach(this); })';

type Manifest = Record<string, unknown>;

function readJson(filePath: string): Manifest {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as Manifest;
}

function writeJson(filePath: string, data: Manifest): void {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function isFeManifest(manifest: Manifest): boolean {
  const targets =
    (manifest["sap.ui5"] as Manifest | undefined)?.routing &&
    ((manifest["sap.ui5"] as Manifest).routing as Manifest).targets;
  if (!targets || typeof targets !== "object") return false;
  return Object.values(targets as Record<string, Manifest>).some((target) =>
    FE_TEMPLATE_MARKERS.includes(String(target.name)),
  );
}

function firstInboundAppUrl(manifest: Manifest): string | undefined {
  const inbounds = (
    (manifest["sap.app"] as Manifest | undefined)?.crossNavigation as
      | Manifest
      | undefined
  )?.inbounds as Record<string, Manifest> | undefined;
  if (!inbounds) return undefined;
  const key = Object.keys(inbounds)[0];
  if (!key) return undefined;
  const inbound = inbounds[key];
  if (inbound.semanticObject && inbound.action) {
    return `${inbound.semanticObject}-${inbound.action}`;
  }
  return key;
}

function discoverFeApps(appFilter?: string): string[] {
  const appRoot = path.join(cds.root, cds.env.folders.app);
  if (!fs.existsSync(appRoot)) return [];

  if (appFilter) {
    const manifestPath = path.join(
      cds.root,
      appFilter,
      "webapp",
      "manifest.json",
    );
    return fs.existsSync(manifestPath) ? [manifestPath] : [];
  }

  const manifests: string[] = [];
  for (const entry of fs.readdirSync(appRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(
      appRoot,
      entry.name,
      "webapp",
      "manifest.json",
    );
    if (fs.existsSync(manifestPath)) manifests.push(manifestPath);
  }
  return manifests;
}

function ensureCompanionConfig(): void {
  const configFile = path.join(cds.root, "package.json");
  const pkg = readJson(configFile);
  const cdsSection = (pkg.cds as Manifest | undefined) ?? {};
  const companion = (cdsSection.companion as Manifest | undefined) ?? {};
  if (!companion.enabled) {
    companion.enabled = true;
  }
  if (!companion.contentDir) companion.contentDir = "companion";
  if (!companion.workarea) companion.workarea = "default";
  const framework =
    (companion.framework as Manifest | undefined) ?? {};
  if (!framework.path) framework.path = ".framework-runtime";
  companion.framework = framework;
  cdsSection.companion = companion;
  pkg.cds = cdsSection;
  writeJson(configFile, pkg);
}

function ensureCompanionStub(appUrl: string): void {
  const companionDir = path.join(cds.root, "companion");
  fs.mkdirSync(companionDir, { recursive: true });
  const stubPath = path.join(companionDir, "app-help.yaml");
  if (fs.existsSync(stubPath)) return;
  const yaml = `schemaVersion: 1
id: app-help
type: HELP
title: Application help
locale: en-US
revision: 1
context:
  appUrl: ${appUrl}
items:
  - id: overview
    kind: document
    title: Overview
    contentHtml: "<p>Replace this with your in-app help content.</p>"
    target:
      helpId: app-page-title
      fe:
        kind: title
`;
  fs.writeFileSync(stubPath, yaml, "utf8");
}

function patchComponentLoader(manifestPath: string, basePath: string): void {
  const webappRoot = path.dirname(manifestPath);
  const candidates = [
    path.join(webappRoot, "Component.js"),
    path.join(webappRoot, "Component.ts"),
  ];
  const componentPath = candidates.find((p) => fs.existsSync(p));
  if (!componentPath) return;

  const source = fs.readFileSync(componentPath, "utf8");
  if (source.includes("cap/companion/ui")) return;

  const loaderConfig = [
    "  sap.ui.loader.config({",
    "    paths: {",
    `      "cap/companion/ui": "${basePath}/ui/",`,
    "    },",
    "  });",
    "",
  ].join("\n");

  const defineMatch = source.match(
    /sap\.ui\.define\(\[[^\]]*\],\s*function\s*\([^)]*\)\s*\{/,
  );
  if (!defineMatch || defineMatch.index === undefined) {
    console.warn(
      `cap-companion: could not patch ${componentPath}; add loader paths for cap/companion/ui`,
    );
    return;
  }
  const insertAt = defineMatch.index + defineMatch[0].length;
  const patched =
    source.slice(0, insertAt) +
    `\n${loaderConfig}` +
    source.slice(insertAt);
  fs.writeFileSync(componentPath, patched, "utf8");
}

function patchManifest(
  manifestPath: string,
  workarea: string,
  basePath: string,
): boolean {
  const manifest = readJson(manifestPath);
  if (!isFeManifest(manifest)) return false;

  const sapUi5 = (manifest["sap.ui5"] as Manifest | undefined) ?? {};
  const resourceRoots =
    (sapUi5.resourceRoots as Record<string, string> | undefined) ?? {};
  resourceRoots["cap.companion.ui"] = `${basePath}/ui/`;
  resourceRoots["cap/companion/ui"] = `${basePath}/ui/`;
  sapUi5.resourceRoots = resourceRoots;
  sapUi5.capCompanion = { basePath, workarea };

  const extendsSection = (sapUi5.extends as Manifest | undefined) ?? {};
  const extensions =
    (extendsSection.extensions as Manifest | undefined) ?? {};
  const controllerExtensions =
    (extensions["sap.ui.controllerExtensions"] as Record<string, Manifest>) ??
    {};

  for (const controller of [LR_CONTROLLER, OP_CONTROLLER]) {
    const existing = controllerExtensions[controller];
    if (!existing?.controllerName) {
      controllerExtensions[controller] = { controllerName: HELP_ANCHOR };
      continue;
    }
    if (existing.controllerName === HELP_ANCHOR) continue;
    patchExistingController(
      manifestPath,
      String(existing.controllerName),
    );
  }

  extensions["sap.ui.controllerExtensions"] = controllerExtensions;
  extendsSection.extensions = extensions;
  sapUi5.extends = extendsSection;
  manifest["sap.ui5"] = sapUi5;
  writeJson(manifestPath, manifest);
  patchComponentLoader(manifestPath, basePath);

  const appUrl = firstInboundAppUrl(manifest);
  if (appUrl) ensureCompanionStub(appUrl);
  return true;
}

function patchExistingController(
  manifestPath: string,
  controllerName: string,
): void {
  const webappRoot = path.dirname(manifestPath);
  const relativePath = controllerName.replace(/\./g, "/") + ".js";
  const controllerPath = path.join(webappRoot, relativePath);
  if (!fs.existsSync(controllerPath)) {
    console.warn(
      `cap-companion: could not patch ${controllerPath}; add to onInit:\n  ${ATTACH_SNIPPET}`,
    );
    return;
  }
  const source = fs.readFileSync(controllerPath, "utf8");
  if (source.includes("HelpAnchor.attach")) return;
  const onInitMatch = source.match(/onInit\s*:\s*function\s*\([^)]*\)\s*\{/);
  if (!onInitMatch || onInitMatch.index === undefined) {
    console.warn(
      `cap-companion: could not patch ${controllerPath}; add to onInit:\n  ${ATTACH_SNIPPET}`,
    );
    return;
  }
  const insertAt = onInitMatch.index + onInitMatch[0].length;
  const patched =
    source.slice(0, insertAt) +
    `\n      ${ATTACH_SNIPPET};` +
    source.slice(insertAt);
  fs.writeFileSync(controllerPath, patched, "utf8");
}

function mergeLaunchpadConfig(basePath: string, workarea: string): void {
  const candidates = [
    path.join(cds.root, "launchpad", "appconfig.json"),
    path.join(cds.root, "app", "launchpad", "appconfig.json"),
  ];
  const configPath = candidates.find((p) => fs.existsSync(p));
  if (!configPath) return;

  const config = readJson(configPath);
  const modulePaths =
    (config.modulePaths as Record<string, string> | undefined) ?? {};
  modulePaths["sap.dfa.help"] = `${basePath}/framework`;
  modulePaths["cap/companion/ui"] = `${basePath}/ui`;
  config.modulePaths = modulePaths;

  const renderers = (config.renderers as Manifest | undefined) ?? {};
  const fiori2 = (renderers.fiori2 as Manifest | undefined) ?? {};
  const componentData = (fiori2.componentData as Manifest | undefined) ?? {};
  const fioriConfig = (componentData.config as Manifest | undefined) ?? {};
  fioriConfig.enableHelp = true;
  componentData.config = fioriConfig;
  fiori2.componentData = componentData;
  renderers.fiori2 = fiori2;
  config.renderers = renderers;

  const bootstrapPlugins =
    (config.bootstrapPlugins as Record<string, Manifest> | undefined) ?? {};
  bootstrapPlugins.CompanionHelp = {
    component: "sap.dfa.help.utils.adapters.fiori",
    url: `${basePath}/framework/utils/adapters/fiori`,
    config: {
      backend: "WPB",
      CMP4: true,
      editor: false,
      readCatalogue: true,
      openImmediately: "true",
      multifile: false,
      playbackTag: "published",
      resourceUrl: `${basePath}/framework`,
      dataUrlWPB: `${basePath}/wa/${workarea}`,
    },
    "sap-ushell-plugin-type": "RendererExtensions",
    enabled: true,
  };
  config.bootstrapPlugins = bootstrapPlugins;
  writeJson(configPath, config);
}

module.exports = class CompanionAdd extends Plugin {
  static help(): string {
    return "SAP Companion (Help4) playback for Fiori Elements apps";
  }

  static hasInProduction(env: Record<string, unknown>): boolean {
    return (env.companion as Manifest | undefined)?.enabled === true;
  }

  options() {
    return [
      {
        name: "app",
        shortcut: "a",
        flag: "--app <path>",
        help: "Single UI app folder (e.g. app/books)",
      },
    ];
  }

  async run(): Promise<void> {
    const appFilter = cds.cli?.options?.app as string | undefined;
    ensureCompanionConfig();
    const pkg = readJson(path.join(cds.root, "package.json"));
    const companion =
      ((pkg.cds as Manifest | undefined)?.companion as Manifest | undefined) ??
      {};
    const basePath = String(companion.basePath ?? "/$companion");
    const workarea = String(companion.workarea ?? "default");
    const manifests = discoverFeApps(appFilter);
    let patched = 0;
    for (const manifestPath of manifests) {
      if (patchManifest(manifestPath, workarea, basePath)) patched += 1;
    }
    mergeLaunchpadConfig(basePath, workarea);

    if (!patched) {
      console.warn(
        "cap-companion: no Fiori Elements manifests found to patch",
      );
    } else {
      console.log(`cap-companion: wired HelpAnchor into ${patched} FE app(s)`);
    }
  }
};
