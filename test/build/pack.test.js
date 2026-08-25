const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

describe("npm pack allowlist", () => {
  it("excludes tests, fixtures, and SAP framework trees", () => {
    const root = path.join(__dirname, "../..");
    const out = execSync("npm pack --dry-run --json", {
      cwd: root,
      encoding: "utf8",
    });
    const files = JSON.parse(out)[0].files.map((f) => f.path);
    expect(files).toContain("package.json");
    expect(files).toContain("cds-plugin.js");
    expect(files.some((f) => f.startsWith("dist/"))).toBe(true);
    expect(files.some((f) => f.includes("test/"))).toBe(false);
    expect(files.some((f) => f.includes("sap/dfa"))).toBe(false);
    expect(files).toContain("LICENSE");
    expect(files).toContain("NOTICE");
    expect(files).toContain("README.md");
  });
});

describe("dist output", () => {
  it("ships compiled cds-plugin entry", () => {
    const entry = path.join(__dirname, "../../dist/cds-plugin.js");
    expect(fs.existsSync(entry)).toBe(true);
  });
});
