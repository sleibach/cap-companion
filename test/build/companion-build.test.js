const path = require("path");
const fs = require("fs");
const {
  registerCompanionBuild,
} = require("../../dist/build/companion-build-plugin");

describe("companion build plugin", () => {
  it("copies content and framework into gen/companion", async () => {
    const root = path.join(__dirname, "../fixtures/build-root");
    const gen = path.join(root, "gen", "companion");
    fs.rmSync(root, { recursive: true, force: true });
    fs.mkdirSync(path.join(root, "companion"), { recursive: true });
    fs.copyFileSync(
      path.join(__dirname, "../fixtures/content/sample-help.yaml"),
      path.join(root, "companion", "sample-help.yaml"),
    );
    fs.cpSync(
      path.join(__dirname, "../fixtures/framework"),
      path.join(root, "licensed-framework"),
      {
        recursive: true,
      },
    );

    const cds = require("@sap/cds");
    const prevRoot = cds.root;
    const prevCompanion = cds.env.companion;
    cds.root = root;
    cds.env.companion = {
      enabled: true,
      workarea: "bookshop",
      contentDir: "companion",
      framework: { path: "licensed-framework", strictVersion: false },
      html: { allowUnsafe: false },
    };

    const build = { register: jest.fn(), tasks: {} };
    build.register = (name, plugin) => {
      build.tasks[name] = plugin;
    };
    registerCompanionBuild(build);
    expect(build.tasks.companion.hasTask()).toBe(true);
    await build.tasks.companion.build({ build: { root } });
    expect(fs.existsSync(path.join(gen, "content", "sample-help.yaml"))).toBe(
      true,
    );
    expect(fs.existsSync(path.join(gen, "framework", "library.js"))).toBe(true);

    cds.root = prevRoot;
    cds.env.companion = prevCompanion;
    fs.rmSync(root, { recursive: true, force: true });
  });
});
