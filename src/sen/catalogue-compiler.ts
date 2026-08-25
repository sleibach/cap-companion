import type {
  CatalogueProject,
  CatalogueQuery,
  ContentProject,
} from "./sen-types";
import { catalogueAppUrl } from "./context-compiler";
import { compileWhen } from "./conditions";

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function localeMatches(projectLocale: string, queryLocales: string[]): boolean {
  if (!queryLocales.length) return true;
  return queryLocales.some(
    (q) =>
      q === projectLocale || projectLocale.startsWith(q.split("-")[0] + "-"),
  );
}

function constraintMatches(
  declared: string | undefined,
  requested: string | undefined,
): boolean {
  if (!requested || requested === "") return true;
  if (!declared) return true;
  return declared === requested;
}

export function matchesCatalogueQuery(
  project: ContentProject,
  query: CatalogueQuery,
): boolean {
  const appUrls = asArray(query.appUrl);
  const projectAppUrl = catalogueAppUrl(project);
  if (appUrls.length && !appUrls.includes(projectAppUrl)) return false;

  const locales = asArray(query.locale);
  if (!localeMatches(project.locale, locales)) return false;

  if (!constraintMatches(project.context.product, query.product)) return false;
  if (!constraintMatches(project.context.version, query.version)) return false;
  if (!constraintMatches(project.context.system, query.system)) return false;
  if (!constraintMatches(project.context.solution, query.solution))
    return false;

  return true;
}

export function compileCatalogueProject(
  project: ContentProject,
): CatalogueProject {
  const revision = String(project.revision);
  return {
    id: project.id,
    loio: project.id,
    contextType: project.type,
    locale: project.locale,
    appUrl: catalogueAppUrl(project),
    product: project.context.product,
    version: project.context.version,
    system: project.context.system,
    solution: project.context.solution,
    title: project.title,
    conditions: compileWhen(project.when) ?? "",
    hidden: 0,
    published: revision,
    maxversion: revision,
    modification_time: "2024-01-01T00:00:00Z",
  };
}

export function compileCatalogue(
  projects: ContentProject[],
  query: CatalogueQuery,
): CatalogueProject[] {
  return projects
    .filter((p) => matchesCatalogueQuery(p, query))
    .map(compileCatalogueProject);
}
