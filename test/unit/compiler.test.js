const path = require("path");
const { compileCatalogue } = require("../../dist/sen/catalogue-compiler");
const {
  compileContextPayload,
  resetMacroCounter,
  catalogueAppUrl,
} = require("../../dist/sen/context-compiler");
const { compileWhen } = require("../../dist/sen/conditions");
const {
  FileContentProvider,
} = require("../../dist/content/file-content-provider");

const config = {
  html: { allowUnsafe: false },
  resolvedContentDir: path.join(__dirname, "../fixtures/content"),
};

function decodeHotspot(encoded) {
  const match = encoded.match(/^WA#(\d+)#(.*)$/);
  expect(match).not.toBeNull();
  const json = decodeURIComponent(
    Buffer.from(match[2], "base64").toString("utf8"),
  );
  return JSON.parse(json);
}

describe("catalogue compiler", () => {
  it("filters by appUrl and returns deterministic projects", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    const matched = compileCatalogue(projects, {
      appUrl: "App-display",
      locale: "en-US",
    });
    expect(matched.map((p) => p.id).sort()).toEqual([
      "sample-help",
      "sample-help-chrome",
      "sample-help-conditions",
      "sample-help-when-extended",
      "sample-tour",
      "sample-tour-autoskip",
    ]);
    const help = matched.find((p) => p.id === "sample-help");
    expect(help).toMatchObject({
      id: "sample-help",
      contextType: "HELP",
      appUrl: "App-display",
    });
  });

  it("returns empty array for non-matching screen", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    expect(compileCatalogue(projects, { appUrl: "Other-display" })).toEqual([]);
  });

  it("returns whatsnew tour with !whatsnew appUrl suffix", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    const project = projects.find((p) => p.id === "sample-whatsnew");
    expect(catalogueAppUrl(project)).toBe("App-display!whatsnew");
    const matched = compileCatalogue(projects, {
      appUrl: ["App-display", "App-display!whatsnew"],
      locale: "en-US",
    });
    const wn = matched.find((p) => p.id === "sample-whatsnew");
    expect(wn?.appUrl).toBe("App-display!whatsnew");
  });

  it("returns locale variants for the same screen", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    const matched = compileCatalogue(projects, {
      appUrl: "App-display",
      locale: ["de-DE", "en-US"],
    });
    expect([...new Set(matched.map((p) => p.locale))].sort()).toEqual([
      "de-DE",
      "en-US",
    ]);
    const deOnly = compileCatalogue(projects, {
      appUrl: "App-display",
      locale: ["de-DE"],
    });
    expect(deOnly.map((p) => p.id)).toEqual(["sample-help-de"]);
  });
});

describe("context compiler", () => {
  beforeEach(() => resetMacroCounter());

  it("emits entity.txt, lesson.js, and context.type keys", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    expect(Object.keys(payload).sort()).toEqual([
      "sample-help/context.type",
      "sample-help/entity.txt",
      "sample-help/lesson.js",
    ]);
    expect(payload["sample-help/context.type"]).toBe("HELP");
    const lesson = payload["sample-help/lesson.js"];
    expect(lesson.tourstops[0].macros[0].macro_template).toBe("define_target");
    expect(lesson.tourstops[0].macros[1].macro_template).toBe("help_tile");
  });

  it("emits WA#2# DataAttrSelector hotspot anchors", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help/lesson.js"];
    const hotspot = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "help_tile" && m.hotspot,
    );
    expect(hotspot?.hotspot).toMatch(/^WA#2#/);
    expect(decodeHotspot(hotspot.hotspot)).toEqual({
      rule: "DataAttrSelector",
      value: "*[data-help-id='books-search']",
    });
  });

  it("keeps document tiles without synthetic hotspot anchors", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help/lesson.js"];
    const document = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "help_tile" && m.caption === "Doc",
    );
    expect(document?.hotspot).toBeUndefined();
    expect(document?.hotspot_style).toBeUndefined();
    expect(document?.bubble_centered).toBeUndefined();
  });

  it("emits Help4-default bubble and tile_icon fields on help tiles", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help/lesson.js"];
    const helpTiles = lesson.tourstops[0].macros.filter(
      (m) => m.macro_template === "help_tile",
    );
    expect(helpTiles.length).toBeGreaterThan(0);
    for (const tile of helpTiles) {
      expect(tile).toMatchObject({
        tile_icon: "noicon",
        bubble_type: tile.caption === "Search" ? "tip" : "action",
        bubble_size: "s",
        bubble_orientation: "auto",
        show_as_button: false,
        showAsButton: false,
      });
    }
  });

  it("emits link_tile with link_to for video items", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help/lesson.js"];
    const video = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "link_tile" && m.caption === "Walkthrough",
    );
    expect(video).toMatchObject({
      tile_icon: "video",
      link_to: "/demo.html",
      link_lightbox: true,
      show_as_button: false,
      showAsButton: false,
    });
  });

  it("emits link_tile for external links without lightbox", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help/lesson.js"];
    const link = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "link_tile" && m.caption === "CAP docs",
    );
    expect(link).toMatchObject({
      tile_icon: "external",
      link_to: "https://cap.cloud.sap/docs/",
      link_lightbox: false,
    });
  });

  it("rejects unsafe link URLs at load time", async () => {
    const fs = require("fs");
    const os = require("os");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cap-companion-"));
    fs.writeFileSync(
      path.join(dir, "bad.yaml"),
      `schemaVersion: 1
id: bad
type: HELP
title: Bad
locale: en-US
revision: 1
context:
  appUrl: App-display
items:
  - id: x
    kind: link
    title: X
    contentUrl: "javascript:alert(1)"
`,
    );
    const provider = new FileContentProvider(dir, config);
    await expect(provider.loadProjects()).rejects.toThrow(
      /unsupported media URL scheme/,
    );
  });

  it("emits guide_click auto_progress arrays for tours", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-tour");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-tour/lesson.js"];
    const steps = lesson.tourstops[0].macros.filter(
      (m) => m.macro_template === "guide_click",
    );
    expect(steps).toHaveLength(4);
    expect(steps[0]).toMatchObject({
      caption: "Welcome",
      bubble_centered: true,
      tourstep_auto_progress: ["next"],
      tourstep_auto_skip: false,
    });
    expect(steps[1]).toMatchObject({
      caption: "Go",
      tourstep_auto_progress: ["click", "next"],
      tourstep_auto_skip: false,
    });
    expect(steps[2]).toMatchObject({
      caption: "Open row",
      tourstep_auto_progress: ["click"],
      tourstep_auto_skip: false,
    });
    expect(steps[3]).toMatchObject({
      caption: "Author",
      tourstep_auto_progress: ["click", "next"],
      tourstep_auto_skip: false,
    });
  });

  it("emits define_target when tourStep.screen changes", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-tour");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-tour/lesson.js"];
    const targets = lesson.tourstops[0].macros.filter(
      (m) => m.macro_template === "define_target",
    );
    expect(targets).toHaveLength(2);
    expect(targets[0].key).toBe("App-display");
    expect(targets[1].key).toBe("Detail-display");
  });

  it("emits whatsnew define_target with !whatsnew suffix", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-whatsnew");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-whatsnew/lesson.js"];
    const target = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "define_target",
    );
    expect(target?.key).toBe("App-display!whatsnew");
  });

  it("emits callout and instant_help on hotspots", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help-conditions");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help-conditions/lesson.js"];
    const callout = lesson.tourstops[0].macros.find(
      (m) => m.caption === "Callout",
    );
    const instant = lesson.tourstops[0].macros.find(
      (m) => m.caption === "Instant help",
    );
    expect(callout).toMatchObject({ callout: true });
    expect(callout.instant_help).toBeUndefined();
    expect(instant).toMatchObject({
      instant_help: true,
      hotspot_style: "ICON",
      hotspot_icon_type: "tip",
    });
  });

  it("emits conditions JSON for API when clauses", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help-conditions");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help-conditions/lesson.js"];
    const author = lesson.tourstops[0].macros.find(
      (m) => m.caption === "Author note",
    );
    const conditions = JSON.parse(author.conditions);
    expect(conditions).toEqual([
      [{ c: "demoRole", v: "author", o: "EQ" }],
    ]);
  });

  it("derives tourstep_auto_skip from fe.autoSkip", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-tour");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-tour/lesson.js"];
    const author = lesson.tourstops[0].macros.find(
      (m) => m.caption === "Author",
    );
    expect(author?.tourstep_auto_skip).toBe(false);
  });

  it("emits show_as_button, splash, title bar, align, and bubble animation", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help-chrome");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help-chrome/lesson.js"];
    const macros = lesson.tourstops[0].macros;

    const compact = macros.find((m) => m.caption === "Compact overview");
    expect(compact).toMatchObject({
      show_title_bar: false,
      tile_icon: "whatsthisapp",
    });

    const aligned = macros.find((m) => m.caption === "Aligned filter");
    expect(aligned).toMatchObject({
      align_with_text: true,
      bubble_animation_type: "pulse",
      bubble_offset: JSON.stringify({ left: 4, top: -2 }),
    });

    const link = macros.find((m) => m.caption === "Panel button link");
    expect(link).toMatchObject({
      show_as_button: true,
      showAsButton: true,
    });

    const video = macros.find((m) => m.caption === "Splash walkthrough");
    expect(video).toMatchObject({
      splash: true,
      splash_option: "once",
    });
  });

  it("emits conditions for url, element, and date when clauses", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-help-when-extended");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-help-when-extended/lesson.js"];
    const macros = lesson.tourstops[0].macros;

    const urlDoc = macros.find((m) => m.caption === "List report only");
    expect(JSON.parse(urlDoc.conditions)).toEqual([
      [{ c: "system_url", v: "App-display", o: "CT", subtype: "" }],
    ]);

    const elementHs = macros.find((m) => m.caption === "Go visible");
    expect(JSON.parse(elementHs.conditions)).toEqual([
      [
        {
          c: "system_element",
          v: "*[data-help-id='books-go']",
          o: "VIS",
          subtype: "",
          anchor: "*[data-help-id='books-go']",
        },
      ],
    ]);

    const datedDoc = macros.find((m) => m.caption === "Date window");
    expect(JSON.parse(datedDoc.conditions)).toEqual([
      [
        { c: "system_date", o: "AFTR", date1: "2020-01-01" },
        { c: "system_date", o: "BFOR", date1: "2030-12-31" },
      ],
    ]);
  });

  it("compileWhen emits url, element, and date groups", () => {
    expect(
      JSON.parse(
        compileWhen({
          urlContains: "Books-display",
          elementVisible: "*[data-help-id='books-go']",
          after: "2020-01-01",
          before: "2030-12-31",
        }),
      ),
    ).toEqual([
      [
        { c: "system_url", v: "Books-display", o: "CT", subtype: "" },
        {
          c: "system_element",
          v: "*[data-help-id='books-go']",
          o: "VIS",
          subtype: "",
          anchor: "*[data-help-id='books-go']",
        },
        { c: "system_date", o: "AFTR", date1: "2020-01-01" },
        { c: "system_date", o: "BFOR", date1: "2030-12-31" },
      ],
    ]);
  });

  it("emits tourstep_auto_skip true when fe.autoSkip is set", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const project = await provider.getProject("sample-tour-autoskip");
    const payload = compileContextPayload(project, config);
    const lesson = payload["sample-tour-autoskip/lesson.js"];
    const step = lesson.tourstops[0].macros.find(
      (m) => m.macro_template === "guide_click",
    );
    expect(step?.tourstep_auto_skip).toBe(true);
  });
});
