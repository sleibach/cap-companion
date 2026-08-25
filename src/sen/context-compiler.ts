import type { CompanionConfig } from "../config";
import { sanitizeHtml } from "../content/sanitize-content";
import { compileWhen } from "./conditions";
import type {
  ContentItem,
  ContentProject,
  LinkItem,
  PresentationFields,
  SenEntityTxt,
  SenLessonJs,
  SenMacro,
  TargetSpec,
  VideoItem,
} from "./sen-types";

let macroCounter = 0;

function nextUid(prefix: string): string {
  macroCounter += 1;
  return `${prefix}-${macroCounter}`;
}

export function resetMacroCounter(): void {
  macroCounter = 0;
}

const SELECTOR_CORE_VERSION = 2;
const WHATSNEW_SCREEN_SUFFIX = "!whatsnew";

// Help4.DEFAULTS (WPB) — matches live BTP Help Topics
const HELP4_TILE_DEFAULTS = {
  tile_icon: "noicon",
  bubble_type: "action",
  bubble_size: "s",
  bubble_orientation: "auto",
} as const;

type TileChromeFields = Pick<
  PresentationFields,
  | "showAsButton"
  | "showTitleBar"
  | "showArrow"
  | "alignWithText"
  | "tileIcon"
  | "bubbleAnimation"
  | "bubbleOffset"
>;

function applyShowAsButton(showAsButton: boolean | undefined, macro: SenMacro): void {
  if (showAsButton) {
    macro.show_as_button = true;
    macro.showAsButton = true;
  } else {
    macro.show_as_button = false;
    macro.showAsButton = false;
  }
}

function applyTileChrome(item: TileChromeFields, macro: SenMacro): void {
  macro.show_title_bar = item.showTitleBar ?? true;
  macro.show_arrow = item.showArrow ?? true;
  if (item.tileIcon) macro.tile_icon = item.tileIcon;
  else if (!macro.tile_icon) macro.tile_icon = HELP4_TILE_DEFAULTS.tile_icon;
  if (item.alignWithText) macro.align_with_text = true;
  if (item.bubbleAnimation) macro.bubble_animation_type = item.bubbleAnimation;
  if (item.bubbleOffset) {
    macro.bubble_offset = JSON.stringify({
      left: item.bubbleOffset.left,
      top: item.bubbleOffset.top,
    });
  }
}

export function catalogueAppUrl(project: ContentProject): string {
  if (project.whatsnew) {
    return `${project.context.appUrl}${WHATSNEW_SCREEN_SUFFIX}`;
  }
  return project.context.appUrl;
}

function resolveScreenKey(project: ContentProject, screen?: string): string {
  const base = screen ?? project.context.appUrl;
  if (project.whatsnew) return `${base}${WHATSNEW_SCREEN_SUFFIX}`;
  return base;
}

function encodeHotspot(target?: TargetSpec): string | undefined {
  if (!target) return undefined;
  const css =
    target.selector ??
    (target.helpId ? `*[data-help-id='${target.helpId}']` : undefined);
  if (!css) return undefined;
  const payload = { rule: "DataAttrSelector", value: css };
  const b64 = Buffer.from(
    encodeURIComponent(JSON.stringify(payload)),
    "utf8",
  ).toString("base64");
  return `WA#${SELECTOR_CORE_VERSION}#${b64}`;
}

function itemTitle(item: { title: string; group?: string }, groupPrefix?: boolean): string {
  if (groupPrefix && item.group) return `${item.group} · ${item.title}`;
  return item.title;
}

function applyPresentation(
  item: PresentationFields & { target?: TargetSpec },
  macro: SenMacro,
  hasHotspot: boolean,
): void {
  let hotspotStyle = item.hotspotStyle;
  if (!hotspotStyle && hasHotspot) hotspotStyle = "CIRCLE";
  if (item.instantHelp && hotspotStyle === "CIRCLE") hotspotStyle = "ICON";

  if (hotspotStyle) macro.hotspot_style = hotspotStyle;
  if (item.hotspotSpotlight) macro.hotspot_spotlight = true;
  if (item.hotspotIconType) macro.hotspot_icon_type = item.hotspotIconType;
  if (item.hotspotIconPos) macro.hotspot_icon_pos = item.hotspotIconPos;
  if (item.bubbleType) macro.bubble_type = item.bubbleType;
  if (item.bubbleSize) macro.bubble_size = item.bubbleSize;
  if (item.bubbleOrientation) macro.bubble_orientation = item.bubbleOrientation;
  if (item.instantHelp && item.target) macro.instant_help = true;
  if (item.callout && item.target) macro.callout = true;
  if (item.hidden) macro.hidden = true;

  const conditions = compileWhen(item.when);
  if (conditions) macro.conditions = conditions;
}

function sortItems(project: ContentProject): ContentItem[] {
  const indexed = project.items.map((item, index) => ({ item, index }));
  indexed.sort((a, b) => {
    const ga = a.item.group ?? "";
    const gb = b.item.group ?? "";
    if (ga !== gb) return ga.localeCompare(gb);
    return a.index - b.index;
  });
  return indexed.map(({ item }) => item);
}

function buildHelpTile(
  item: ContentItem,
  config: CompanionConfig,
  groupPrefix?: boolean,
): SenMacro {
  const doc = item as {
    title: string;
    group?: string;
    summary?: string;
    contentHtml: string;
    target?: TargetSpec;
  } & PresentationFields;
  const hs = encodeHotspot(doc.target);
  const macro: SenMacro = {
    macro_template: "help_tile",
    uid: nextUid("tile"),
    duration: 0,
    time: 0,
    caption: itemTitle(doc, groupPrefix),
    bubble_text: sanitizeHtml(doc.contentHtml, config),
    ...HELP4_TILE_DEFAULTS,
  };
  if (doc.summary) macro.tile_text = doc.summary;
  if (hs) macro.hotspot = hs;
  applyTileChrome(doc, macro);
  applyShowAsButton(doc.showAsButton, macro);
  applyPresentation(doc, macro, !!hs);
  return macro;
}

function buildLinkTile(item: VideoItem | LinkItem): SenMacro {
  const isVideo = item.kind === "video";
  const lightbox = isVideo ? true : (item.lightbox ?? false);
  const tileIcon = isVideo
    ? "video"
    : (item.tileIcon ?? (lightbox ? "link" : "external"));
  const macro: SenMacro = {
    macro_template: "link_tile",
    uid: nextUid("link"),
    duration: 0,
    time: 0,
    caption: item.title,
    tile_text: item.summary ?? "",
    tile_icon: tileIcon,
    link_to: item.contentUrl,
    link_lightbox: lightbox,
    lightbox_sizing: item.lightboxSizing ?? "client",
    lightbox_size: item.lightboxSize
      ? JSON.stringify({
          width: item.lightboxSize.width,
          height: item.lightboxSize.height,
        })
      : JSON.stringify({ width: 800, height: 600 }),
  };
  applyShowAsButton(item.showAsButton, macro);
  if (item.splash) macro.splash = true;
  if (item.splashOption) macro.splash_option = item.splashOption;
  if (item.hidden) macro.hidden = true;
  const conditions = compileWhen(item.when);
  if (conditions) macro.conditions = conditions;
  return macro;
}

function buildDefineTarget(screen: string): SenMacro {
  return {
    macro_template: "define_target",
    uid: nextUid("target"),
    duration: 0,
    time: 0,
    key: screen,
  };
}

function tourStepAutoProgress(
  target: TargetSpec | undefined,
  hasHotspot: boolean,
  centered: boolean,
): string[] {
  if (!hasHotspot || centered) return ["next"];
  if (target?.fe?.kind === "row") return ["click"];
  return ["click", "next"];
}

function buildGuideClick(
  step: ContentItem,
  config: CompanionConfig,
  groupPrefix?: boolean,
): SenMacro {
  const tour = step as {
    title: string;
    group?: string;
    contentHtml: string;
    target?: TargetSpec;
    centered?: boolean;
  } & PresentationFields;
  const hs = encodeHotspot(tour.target);
  const hasHotspot = !!hs;
  const centered = !!tour.centered;
  const macro: SenMacro = {
    macro_template: "guide_click",
    uid: nextUid("step"),
    duration: 0,
    time: 0,
    caption: itemTitle(tour, groupPrefix),
    bubble_text: sanitizeHtml(tour.contentHtml, config),
    ...HELP4_TILE_DEFAULTS,
    bubble_centered: centered,
    tourstep_auto_progress: tourStepAutoProgress(
      tour.target,
      hasHotspot,
      centered,
    ),
    tourstep_auto_skip: !!tour.target?.fe?.autoSkip,
  };
  if (hs) macro.hotspot = hs;
  applyTileChrome(tour, macro);
  applyShowAsButton(tour.showAsButton, macro);
  applyPresentation(tour, macro, hasHotspot);
  if (!macro.hotspot_style && hasHotspot) macro.hotspot_style = "CIRCLE";
  return macro;
}

function buildMacros(
  project: ContentProject,
  config: CompanionConfig,
): SenMacro[] {
  const macros: SenMacro[] = [];
  let currentScreen = resolveScreenKey(project);
  const items = sortItems(project);
  const groupPrefix = project.groupPrefix;

  if (project.type === "HELP") {
    macros.push(buildDefineTarget(currentScreen));
    for (const item of items) {
      if (item.kind === "document" || item.kind === "hotspot") {
        macros.push(buildHelpTile(item, config, groupPrefix));
      } else if (item.kind === "video" || item.kind === "link") {
        macros.push(buildLinkTile(item));
      }
    }
    return macros;
  }

  if (project.type === "TOUR") {
    macros.push(buildDefineTarget(currentScreen));
    for (const item of items) {
      if (item.kind !== "tourStep") continue;
      const stepScreen = item.screen
        ? resolveScreenKey(project, item.screen)
        : currentScreen;
      if (stepScreen !== currentScreen) {
        currentScreen = stepScreen;
        macros.push(buildDefineTarget(currentScreen));
      }
      macros.push(buildGuideClick(item, config, groupPrefix));
    }
    if (macros.length === 1) {
      macros.push({
        macro_template: "guide_click",
        uid: nextUid("step"),
        duration: 0,
        time: 0,
        caption: project.title,
        bubble_text: "<p>Tour</p>",
        bubble_centered: true,
        show_title_bar: true,
        show_arrow: true,
        show_as_button: false,
        showAsButton: false,
        ...HELP4_TILE_DEFAULTS,
        hotspot_style: "CIRCLE",
        tourstep_auto_progress: ["next"],
        tourstep_auto_skip: false,
      });
    }
    return macros;
  }

  return macros;
}

export function compileEntityTxt(project: ContentProject): SenEntityTxt {
  const projectConditions = compileWhen(project.when) ?? "";
  return {
    uid: project.id,
    tclass: "lesson",
    context_id: `xRay=${project.context.appUrl}`,
    sub_type: project.type === "TOUR" ? "tour" : "help",
    caption: project.title,
    description: project.title,
    language: project.locale,
    h4_loio: project.id,
    h4_product: project.context.product,
    h4_product_version: project.context.version,
    h4_system: project.context.system,
    conditions: projectConditions,
    hidden: 0,
    macroset: "default",
    mastery_score_percent: "0",
    max_score_percent: "100",
    modification_time: "2024-01-01T00:00:00Z",
    created_by: "cap-companion",
    creation_time: "2024-01-01T00:00:00Z",
    creator: "cap-companion",
  };
}

export function compileLessonJs(
  project: ContentProject,
  config: CompanionConfig,
): SenLessonJs {
  resetMacroCounter();
  const macros = buildMacros(project, config);
  return {
    global_params: {},
    user_header: {
      title: project.title,
      language: project.locale,
      version: String(project.revision),
      author: "cap-companion",
      comment: "",
      shelftype: project.type === "TOUR" ? "tour" : "help",
      audio_ext: "",
      mastery_score_percent: "0",
      max_score_percent: "100",
    },
    tourstops: [
      {
        uid: `${project.id}-stop-1`,
        title: project.title,
        duration: 0,
        callable: true,
        jumpable: true,
        visible: true,
        macros,
      },
    ],
  };
}

export function compileContextPayload(
  project: ContentProject,
  config: CompanionConfig,
): Record<string, unknown> {
  const entityKey = `${project.id}/entity.txt`;
  const lessonKey = `${project.id}/lesson.js`;
  const typeKey = `${project.id}/context.type`;
  return {
    [entityKey]: compileEntityTxt(project),
    [lessonKey]: compileLessonJs(project, config),
    [typeKey]: project.type,
  };
}
