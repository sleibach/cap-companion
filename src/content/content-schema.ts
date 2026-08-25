import { z } from "zod";

const feLocatorSchema = z
  .object({
    kind: z.enum([
      "search",
      "go",
      "table",
      "column",
      "field",
      "title",
      "row",
      "filterField",
    ]),
    property: z.string().min(1).optional(),
    autoSkip: z.boolean().optional(),
  })
  .superRefine((fe, ctx) => {
    const needsProperty = ["filterField", "column", "field"].includes(fe.kind);
    if (needsProperty && !fe.property) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `fe.kind ${fe.kind} requires property`,
      });
    }
  });

const targetSchema = z
  .object({
    helpId: z.string().min(1).optional(),
    selector: z.string().min(1).optional(),
    fe: feLocatorSchema.optional(),
  })
  .refine((t) => !!(t.helpId || t.selector), {
    message: "target requires helpId or selector",
  });

const bubbleTypeSchema = z.enum([
  "start",
  "end",
  "important",
  "info",
  "note",
  "tip",
  "action",
]);

const bubbleSizeSchema = z.enum(["s", "m", "l"]);

const bubbleOrientationSchema = z.enum(["auto", "W", "N", "S", "E"]);

const hotspotStyleSchema = z.enum([
  "CIRCLE",
  "ICON",
  "RECTANGLE",
  "UNDERLINE",
  "TRIANGLE",
  "NUMBERED",
]);

const tileIconSchema = z.enum([
  "noicon",
  "whatsthisapp",
  "link",
  "video",
  "prerequisites",
  "faq",
  "pdf",
  "external",
  "support",
]);

const hotspotIconTypeSchema = z.enum([
  "attachment",
  "help",
  "info",
  "learn",
  "link",
  "news",
  "step",
  "star",
  "support",
  "tip",
  "tour",
  "whatsnew",
  "change",
  "compliance",
  "maintain",
  "note",
  "update",
  "warning",
]);

const hotspotIconPosSchema = z.enum([
  "R",
  "Q",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
]);

const bubbleAnimationSchema = z.enum([
  "default",
  "expand",
  "fade",
  "pulse",
  "scaleup",
  "shake",
  "shrink",
  "wobble",
]);

const bubbleOffsetSchema = z.object({
  left: z.number(),
  top: z.number(),
});

const splashOptionSchema = z.enum(["once", "always"]);

const whenSchema = z.object({
  urlContains: z.string().min(1).optional(),
  elementVisible: z.string().min(1).optional(),
  after: z.string().min(1).optional(),
  before: z.string().min(1).optional(),
  api: z.record(z.union([z.string(), z.boolean()])).optional(),
});

const presentationMixin = {
  bubbleType: bubbleTypeSchema.optional(),
  bubbleSize: bubbleSizeSchema.optional(),
  bubbleOrientation: bubbleOrientationSchema.optional(),
  bubbleAnimation: bubbleAnimationSchema.optional(),
  bubbleOffset: bubbleOffsetSchema.optional(),
  hotspotStyle: hotspotStyleSchema.optional(),
  hotspotSpotlight: z.boolean().optional(),
  hotspotIconType: hotspotIconTypeSchema.optional(),
  hotspotIconPos: hotspotIconPosSchema.optional(),
  instantHelp: z.boolean().optional(),
  callout: z.boolean().optional(),
  hidden: z.boolean().optional(),
  group: z.string().min(1).optional(),
  showAsButton: z.boolean().optional(),
  showTitleBar: z.boolean().optional(),
  showArrow: z.boolean().optional(),
  alignWithText: z.boolean().optional(),
  tileIcon: tileIconSchema.optional(),
  when: whenSchema.optional(),
};

const documentItem = z.object({
  id: z.string().min(1),
  kind: z.literal("document"),
  title: z.string().min(1),
  summary: z.string().optional(),
  contentHtml: z.string().min(1),
  target: targetSchema.optional(),
  ...presentationMixin,
});

const hotspotItem = z
  .object({
    id: z.string().min(1),
    kind: z.literal("hotspot"),
    title: z.string().min(1),
    summary: z.string().optional(),
    contentHtml: z.string().min(1),
    target: targetSchema,
    ...presentationMixin,
  })
  .superRefine((item, ctx) => {
    if ((item.instantHelp || item.callout) && !item.target) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "instantHelp and callout require target",
        path: ["instantHelp"],
      });
    }
  });

const linkFields = {
  contentUrl: z.string().min(1),
  lightbox: z.boolean().optional(),
  tileIcon: tileIconSchema.optional(),
  lightboxSizing: z.string().optional(),
  lightboxSize: z
    .object({
      width: z.number().positive(),
      height: z.number().positive(),
    })
    .optional(),
  showAsButton: z.boolean().optional(),
  splash: z.boolean().optional(),
  splashOption: splashOptionSchema.optional(),
};

const videoItem = z.object({
  id: z.string().min(1),
  kind: z.literal("video"),
  title: z.string().min(1),
  summary: z.string().optional(),
  ...linkFields,
  group: z.string().min(1).optional(),
  hidden: z.boolean().optional(),
  when: whenSchema.optional(),
});

const linkItem = z.object({
  id: z.string().min(1),
  kind: z.literal("link"),
  title: z.string().min(1),
  summary: z.string().optional(),
  ...linkFields,
  group: z.string().min(1).optional(),
  hidden: z.boolean().optional(),
  when: whenSchema.optional(),
});

const tourStepItem = z.object({
  id: z.string().min(1),
  kind: z.literal("tourStep"),
  title: z.string().min(1),
  contentHtml: z.string().min(1),
  target: targetSchema.optional(),
  centered: z.boolean().optional(),
  screen: z.string().optional(),
  ...presentationMixin,
});

export const contentProjectSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/),
    type: z.enum(["HELP", "TOUR"]),
    title: z.string().min(1),
    locale: z.string().min(2),
    revision: z.number().int().positive(),
    whatsnew: z.boolean().optional(),
    groupPrefix: z.boolean().optional(),
    when: whenSchema.optional(),
    context: z.object({
      appUrl: z.string().min(1),
      product: z.string().optional(),
      version: z.string().optional(),
      system: z.string().optional(),
      solution: z.string().optional(),
    }),
    items: z
      .array(
        z.union([
          documentItem,
          hotspotItem,
          videoItem,
          linkItem,
          tourStepItem,
        ]),
      )
      .min(1),
  })
  .superRefine((project, ctx) => {
    const ids = new Set<string>();
    for (const item of project.items) {
      if (ids.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `duplicate item id: ${item.id}`,
        });
      }
      ids.add(item.id);
    }
    if (project.whatsnew && project.type !== "TOUR") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "whatsnew is only allowed on TOUR projects",
      });
    }
    if (
      project.type === "TOUR" &&
      !project.items.some((i) => i.kind === "tourStep")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "TOUR requires at least one tourStep item",
      });
    }
  });

export type ParsedContentProject = z.infer<typeof contentProjectSchema>;
