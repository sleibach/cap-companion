const path = require("path");
const {
  validateFrameworkRoot,
} = require("../../dist/framework/framework-resolver");
const { normalizeBasePath } = require("../../dist/config");

describe("config", () => {
  it("normalizes base paths", () => {
    expect(normalizeBasePath("/$companion/")).toBe("/$companion");
    expect(() => normalizeBasePath("../bad")).toThrow();
  });

  it("resolves framework path from gen and .framework-runtime candidates", () => {
    const path = require("path");
    const {
      resolveConfiguredFrameworkPath,
      resolveFrameworkPathCandidates,
    } = require("../../dist/config");
    const fixture = path.join(__dirname, "../fixtures/framework");
    const prev = process.env.CAP_COMPANION_FRAMEWORK_PATH;
    process.env.CAP_COMPANION_FRAMEWORK_PATH = fixture;
    try {
      expect(resolveConfiguredFrameworkPath({ strictVersion: false })).toBe(
        fixture,
      );
      expect(
        resolveFrameworkPathCandidates({ strictVersion: false }),
      ).toContain(fixture);
    } finally {
      if (prev === undefined) delete process.env.CAP_COMPANION_FRAMEWORK_PATH;
      else process.env.CAP_COMPANION_FRAMEWORK_PATH = prev;
    }
  });
});

describe("framework resolver", () => {
  it("accepts minimal fixture runtime in non-strict mode", () => {
    const root = path.join(__dirname, "../fixtures/framework");
    const res = validateFrameworkRoot(root, false);
    expect(res.version).toBe("4.0.28");
  });

  it("rejects incomplete runtime", () => {
    expect(() =>
      validateFrameworkRoot(path.join(__dirname, "../fixtures/content"), false),
    ).toThrow(/incomplete/);
  });
});

describe("sanitize-content", () => {
  const { sanitizeHtml } = require("../../dist/content/sanitize-content");
  const cfg = { html: { allowUnsafe: false } };

  it("strips script tags", () => {
    expect(sanitizeHtml("<p>ok</p><script>alert(1)</script>", cfg)).toBe(
      "<p>ok</p>",
    );
  });

  it("keeps Help4 text-style markup and https links", () => {
    const html =
      '<p>Use <span class="uicontrol">Go</span>.</p>' +
      '<p><a href="https://help.sap.com/docs/btp">BTP docs</a></p>' +
      '<div class="note_box"><h2>Note</h2><p>Demo</p></div>';
    const out = sanitizeHtml(html, cfg);
    expect(out).toContain('class="uicontrol"');
    expect(out).toContain('href="https://help.sap.com/docs/btp"');
    expect(out).toContain('class="note_box"');
    expect(out).not.toContain("<script");
  });
});
