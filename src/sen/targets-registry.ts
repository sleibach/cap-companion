import type { ContentItem, ContentProject, FeTarget } from "./sen-types";

function itemTarget(item: ContentItem): FeTarget | undefined {
  const target = "target" in item ? item.target : undefined;
  if (!target?.helpId || !target.fe) return undefined;
  return { helpId: target.helpId, fe: target.fe };
}

export function compileTargets(
  projects: ContentProject[],
  appUrl: string,
): { appUrl: string; targets: FeTarget[] } {
  const byHelpId = new Map<string, FeTarget>();
  for (const project of projects) {
    if (project.context.appUrl !== appUrl) continue;
    for (const item of project.items) {
      const target = itemTarget(item);
      if (target) byHelpId.set(target.helpId, target);
    }
  }
  return {
    appUrl,
    targets: [...byHelpId.values()].sort((a, b) =>
      a.helpId.localeCompare(b.helpId),
    ),
  };
}
