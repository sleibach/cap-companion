const path = require("path");
const { compileTargets } = require("../../dist/sen/targets-registry");
const { contentProjectSchema } = require("../../dist/content/content-schema");
const {
  FileContentProvider,
} = require("../../dist/content/file-content-provider");

const config = {
  html: { allowUnsafe: false },
  resolvedContentDir: path.join(__dirname, "../fixtures/content"),
};

describe("targets registry", () => {
  it("collects fe locators for a screen", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    const payload = compileTargets(projects, "App-display");
    expect(payload.appUrl).toBe("App-display");
    expect(payload.targets).toEqual(
      expect.arrayContaining([
        { helpId: "books-go", fe: { kind: "go" } },
        {
          helpId: "books-field-author",
          fe: { kind: "field", property: "author" },
        },
      ]),
    );
  });

  it("dedupes helpIds across help and tour projects", async () => {
    const provider = new FileContentProvider(config.resolvedContentDir, config);
    const projects = await provider.loadProjects();
    const payload = compileTargets(projects, "App-display");
    const goTargets = payload.targets.filter((t) => t.helpId === "books-go");
    expect(goTargets).toHaveLength(1);
  });
});

describe("content schema fe locators", () => {
  it("requires property for filterField", () => {
    const result = contentProjectSchema.safeParse({
      schemaVersion: 1,
      id: "bad",
      type: "HELP",
      title: "Bad",
      locale: "en-US",
      revision: 1,
      context: { appUrl: "X-display" },
      items: [
        {
          id: "hs",
          kind: "hotspot",
          title: "T",
          contentHtml: "<p>x</p>",
          target: { helpId: "x", fe: { kind: "filterField" } },
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
