import fs from "fs";
import path from "path";
import { parse as parseYaml } from "yaml";
import type { CompanionConfig } from "../config";
import { contentProjectSchema } from "./content-schema";
import { assertSafeMediaUrl } from "./sanitize-content";
import type { ContentProject } from "../sen/sen-types";

export interface ContentProvider {
  loadProjects(): Promise<ContentProject[]>;
  getProject(id: string): Promise<ContentProject | undefined>;
}

function readProjectFile(filePath: string): ContentProject {
  const raw = fs.readFileSync(filePath, "utf8");
  const ext = path.extname(filePath).toLowerCase();
  const data = ext === ".json" ? JSON.parse(raw) : parseYaml(raw);
  const parsed = contentProjectSchema.safeParse(data);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`${filePath}: ${detail}`);
  }
  for (const item of parsed.data.items) {
    if (item.kind === "video" || item.kind === "link") {
      assertSafeMediaUrl(item.contentUrl);
    }
  }
  return parsed.data as ContentProject;
}

export class FileContentProvider implements ContentProvider {
  constructor(
    private readonly contentDir: string,
    private readonly config: CompanionConfig,
  ) {}

  private listFiles(): string[] {
    if (!fs.existsSync(this.contentDir)) return [];
    return fs
      .readdirSync(this.contentDir)
      .filter((f) => /\.(ya?ml|json)$/i.test(f))
      .map((f) => path.join(this.contentDir, f));
  }

  async loadProjects(): Promise<ContentProject[]> {
    const projects: ContentProject[] = [];
    const seen = new Set<string>();
    for (const file of this.listFiles()) {
      const project = readProjectFile(file);
      if (seen.has(project.id)) {
        throw new Error(`duplicate project id ${project.id} in ${file}`);
      }
      seen.add(project.id);
      projects.push(project);
    }
    return projects.sort((a, b) => a.id.localeCompare(b.id));
  }

  async getProject(id: string): Promise<ContentProject | undefined> {
    const projects = await this.loadProjects();
    return projects.find((p) => p.id === id);
  }
}

export function createContentProvider(
  config: CompanionConfig,
): ContentProvider {
  return new FileContentProvider(config.resolvedContentDir, config);
}
