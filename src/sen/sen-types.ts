import type { WhenCondition } from "./conditions";

export interface CatalogueQuery {
  locale?: string | string[];
  appUrl?: string | string[];
  product?: string;
  version?: string;
  system?: string;
  solution?: string;
}

export interface CatalogueProject {
  id: string;
  loio: string;
  contextType: "HELP" | "TOUR";
  locale: string;
  appUrl: string;
  product?: string;
  version?: string;
  system?: string;
  solution?: string;
  title: string;
  conditions?: string;
  hidden?: boolean | number;
  published?: string | number;
  maxversion?: string | number;
  modification_time?: string;
}

export interface SenMacro {
  macro_template: string;
  uid: string;
  duration?: number;
  time?: number;
  [key: string]: unknown;
}

export interface SenLessonJs {
  global_params: Record<string, unknown>;
  user_header: Record<string, unknown>;
  tourstops: Array<{
    uid: string;
    title?: string;
    duration?: number;
    callable?: boolean;
    jumpable?: boolean;
    visible?: boolean;
    macros: SenMacro[];
  }>;
}

export interface SenEntityTxt {
  uid: string;
  tclass: string;
  context_id: string;
  sub_type: string;
  caption: string;
  description?: string;
  language: string;
  h4_loio: string;
  h4_product?: string;
  h4_product_version?: string;
  h4_system?: string;
  conditions?: string;
  hidden?: boolean | number;
  macroset?: string;
  mastery_score_percent?: string;
  max_score_percent?: string;
  modification_time?: string;
  created_by?: string;
  creation_time?: string;
  creator?: string;
}

export interface CatalogueResponse {
  response: CatalogueProject[];
}

export interface ContextResponse {
  response: Array<Record<string, unknown>>;
}

export type BubbleType =
  | "start"
  | "end"
  | "important"
  | "info"
  | "note"
  | "tip"
  | "action";

export type BubbleSize = "s" | "m" | "l";

export type BubbleOrientation = "auto" | "W" | "N" | "S" | "E";

export type HotspotStyle =
  | "CIRCLE"
  | "ICON"
  | "RECTANGLE"
  | "UNDERLINE"
  | "TRIANGLE"
  | "NUMBERED";

export type TileIcon =
  | "noicon"
  | "whatsthisapp"
  | "link"
  | "video"
  | "prerequisites"
  | "faq"
  | "pdf"
  | "external"
  | "support";

export type HotspotIconType =
  | "attachment"
  | "help"
  | "info"
  | "learn"
  | "link"
  | "news"
  | "step"
  | "star"
  | "support"
  | "tip"
  | "tour"
  | "whatsnew"
  | "change"
  | "compliance"
  | "maintain"
  | "note"
  | "update"
  | "warning";

export type HotspotIconPos =
  | "R"
  | "Q"
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P";

export type BubbleAnimation =
  | "default"
  | "expand"
  | "fade"
  | "pulse"
  | "scaleup"
  | "shake"
  | "shrink"
  | "wobble";

export type SplashOption = "once" | "always";

export interface PresentationFields {
  bubbleType?: BubbleType;
  bubbleSize?: BubbleSize;
  bubbleOrientation?: BubbleOrientation;
  bubbleAnimation?: BubbleAnimation;
  bubbleOffset?: { left: number; top: number };
  hotspotStyle?: HotspotStyle;
  hotspotSpotlight?: boolean;
  hotspotIconType?: HotspotIconType;
  hotspotIconPos?: HotspotIconPos;
  instantHelp?: boolean;
  callout?: boolean;
  hidden?: boolean;
  group?: string;
  showAsButton?: boolean;
  showTitleBar?: boolean;
  showArrow?: boolean;
  alignWithText?: boolean;
  tileIcon?: TileIcon;
  when?: WhenCondition;
}

export interface ContentProject {
  schemaVersion: number;
  id: string;
  type: "HELP" | "TOUR";
  title: string;
  locale: string;
  revision: number;
  whatsnew?: boolean;
  groupPrefix?: boolean;
  when?: WhenCondition;
  context: {
    appUrl: string;
    product?: string;
    version?: string;
    system?: string;
    solution?: string;
  };
  items: ContentItem[];
}

export type ContentItem =
  | DocumentItem
  | HotspotItem
  | VideoItem
  | LinkItem
  | TourStepItem;

export interface DocumentItem extends PresentationFields {
  id: string;
  kind: "document";
  title: string;
  summary?: string;
  contentHtml: string;
  target?: TargetSpec;
}

export interface HotspotItem extends PresentationFields {
  id: string;
  kind: "hotspot";
  title: string;
  summary?: string;
  contentHtml: string;
  target: TargetSpec;
}

export interface LinkMediaFields {
  contentUrl: string;
  lightbox?: boolean;
  tileIcon?: TileIcon;
  lightboxSizing?: string;
  lightboxSize?: { width: number; height: number };
  showAsButton?: boolean;
  splash?: boolean;
  splashOption?: SplashOption;
}

export interface VideoItem extends LinkMediaFields {
  id: string;
  kind: "video";
  title: string;
  summary?: string;
  group?: string;
  hidden?: boolean;
  when?: WhenCondition;
}

export interface LinkItem extends LinkMediaFields {
  id: string;
  kind: "link";
  title: string;
  summary?: string;
  group?: string;
  hidden?: boolean;
  when?: WhenCondition;
}

export interface TourStepItem extends PresentationFields {
  id: string;
  kind: "tourStep";
  title: string;
  contentHtml: string;
  target?: TargetSpec;
  centered?: boolean;
  screen?: string;
}

export type FeLocatorKind =
  | "search"
  | "go"
  | "table"
  | "column"
  | "field"
  | "title"
  | "row"
  | "filterField";

export interface FeLocator {
  kind: FeLocatorKind;
  property?: string;
  autoSkip?: boolean;
}

export interface TargetSpec {
  helpId?: string;
  selector?: string;
  fe?: FeLocator;
}

export interface FeTarget {
  helpId: string;
  fe: FeLocator;
}
