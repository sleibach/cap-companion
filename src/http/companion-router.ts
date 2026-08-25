import express, { type Request, type Response, type Router } from "express";
import fs from "fs";
import path from "path";
import type { CompanionConfig } from "../config";
import type { ContentProvider } from "../content/file-content-provider";
import { compileCatalogue } from "../sen/catalogue-compiler";
import { compileContextPayload } from "../sen/context-compiler";
import { compileTargets } from "../sen/targets-registry";
import type { FrameworkResolution } from "../framework/framework-resolver";
import { parseContextId, parseEncodedQuery } from "./encoded-query";

const NO_CACHE = "no-cache, no-store";

/** Express path-to-regexp treats `$` as EOL — match literal dollar like cds-launchpad-plugin */
function expressMountPath(basePath: string): string {
  return basePath.replace(/\$/g, "[\\$]");
}

function sendJson(res: Response, status: number, body: unknown): void {
  res.setHeader("Cache-Control", NO_CACHE);
  res.status(status).json(body);
}

/** UI5 requests Component-preload.js first; an HTML 404 is treated as a script error. */
function serveGeneratedPreload(frameworkRoot: string) {
  return (req: Request, res: Response, next: express.NextFunction) => {
    if (!req.path.endsWith("-preload.js")) return next();
    const moduleFile = req.path.replace(/^-?\/?/, "").replace(/-preload\.js$/, ".js");
    const abs = path.resolve(frameworkRoot, moduleFile);
    if (!abs.startsWith(path.resolve(frameworkRoot) + path.sep)) {
      res.status(400).end();
      return;
    }
    if (!fs.existsSync(abs)) {
      res.status(404).type("application/javascript").send("/* missing preload */\n");
      return;
    }
    const moduleName = `sap/dfa/help/${moduleFile.replace(/\\/g, "/")}`;
    const src = fs.readFileSync(abs, "utf8");
    res.type("application/javascript");
    res.send(`sap.ui.require.preload({${JSON.stringify(moduleName)}:${JSON.stringify(src)}});\n`);
  };
}

export function createCompanionRouter(
  config: CompanionConfig,
  provider: ContentProvider,
  framework?: FrameworkResolution,
): Router {
  const router = express.Router();

  if (framework) {
    const staticRoot = framework.root;
    router.use("/framework", serveGeneratedPreload(staticRoot));
    router.use(
      "/framework",
      express.static(staticRoot, {
        dotfiles: "deny",
        index: false,
        fallthrough: true,
        etag: true,
        maxAge: "1h",
      }),
    );
  }

  router.get(
    `/pub/:workarea/.catalogue`,
    async (req: Request, res: Response) => {
      if (req.params.workarea !== config.workarea) {
        sendJson(res, 404, { response: [] });
        return;
      }
      let query;
      try {
        query = parseEncodedQuery(req.originalUrl);
      } catch (err) {
        sendJson(res, 400, { error: (err as Error).message });
        return;
      }
      const projects = await provider.loadProjects();
      const response = compileCatalogue(projects, query);
      sendJson(res, 200, { response });
    },
  );

  router.get(`/pub/:workarea/.targets`, async (req: Request, res: Response) => {
    if (req.params.workarea !== config.workarea) {
      sendJson(res, 404, { error: "unknown workarea" });
      return;
    }
    const appUrl = String(req.query.appUrl ?? "").trim();
    if (!appUrl) {
      sendJson(res, 400, { error: "appUrl query parameter is required" });
      return;
    }
    const projects = await provider.loadProjects();
    sendJson(res, 200, compileTargets(projects, appUrl));
  });

  router.get(`/pub/:workarea/.context`, async (req: Request, res: Response) => {
    if (req.params.workarea !== config.workarea) {
      sendJson(res, 404, { error: "unknown workarea" });
      return;
    }
    let projectId: string;
    try {
      projectId = parseContextId(req.originalUrl);
    } catch (err) {
      sendJson(res, 400, { error: (err as Error).message });
      return;
    }
    const project = await provider.getProject(projectId);
    if (!project) {
      sendJson(res, 404, { error: "unknown project" });
      return;
    }
    sendJson(res, 200, { response: [compileContextPayload(project, config)] });
  });

  router.get(`/wa/:workarea`, (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", NO_CACHE);
    res.status(200).type("text/plain").send("cap-companion playback workarea");
  });

  return router;
}

function resolveUiRoot(): string {
  return path.join(__dirname, "..", "..", "ui");
}

export function mountCompanion(
  app: express.Application,
  config: CompanionConfig,
  provider: ContentProvider,
  framework?: FrameworkResolution,
): void {
  const router = createCompanionRouter(config, provider, framework);
  const mount = expressMountPath(config.basePath);
  app.use(mount, router);

  const uiRoot = resolveUiRoot();
  if (fs.existsSync(uiRoot)) {
    app.use(
      `${mount}/ui`,
      express.static(uiRoot, {
        dotfiles: "deny",
        index: false,
        fallthrough: false,
        etag: true,
        maxAge: "1h",
      }),
    );
  }

  const mediaDir = path.join(config.resolvedContentDir, "media");
  if (fs.existsSync(mediaDir)) {
    app.use(
      `${mount}/media`,
      express.static(mediaDir, {
        dotfiles: "deny",
        index: false,
        fallthrough: false,
      }),
    );
  }
}
