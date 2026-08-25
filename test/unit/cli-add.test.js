const fs = require("fs");
const os = require("os");
const path = require("path");
const cds = require("@sap/cds");

const CompanionAdd = require("../../dist/cli/add");

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

describe("cds add companion", () => {
  let tmpRoot;
  let previousRoot;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cap-companion-add-"));
    previousRoot = cds.root;
    cds.root = tmpRoot;
    cds.cli = cds.cli || {};
    cds.cli.options = {};
    cds.env = cds.env || {};
    cds.env.folders = { app: "app" };
  });

  afterEach(() => {
    cds.root = previousRoot;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("patches FE manifest with HelpAnchor and resourceRoots", async () => {
    const manifest = {
      "sap.app": {
        crossNavigation: {
          inbounds: {
            "books-display": {
              semanticObject: "Books",
              action: "display",
            },
          },
        },
      },
      "sap.ui5": {
        routing: {
          targets: {
            BooksList: { name: "sap.fe.templates.ListReport" },
            BooksObjectPage: { name: "sap.fe.templates.ObjectPage" },
          },
        },
      },
    };
    writeJson(path.join(tmpRoot, "package.json"), { cds: { companion: {} } });
    writeJson(
      path.join(tmpRoot, "app/books/webapp/manifest.json"),
      manifest,
    );

    const adder = new CompanionAdd();
    await adder.run();

    const pkg = JSON.parse(
      fs.readFileSync(path.join(tmpRoot, "package.json"), "utf8"),
    );
    expect(pkg.cds.companion.enabled).toBe(true);

    const patched = JSON.parse(
      fs.readFileSync(
        path.join(tmpRoot, "app/books/webapp/manifest.json"),
        "utf8",
      ),
    );
    expect(patched["sap.ui5"].resourceRoots["cap.companion.ui"]).toBe(
      "/$companion/ui/",
    );
    expect(patched["sap.ui5"].resourceRoots["cap/companion/ui"]).toBe(
      "/$companion/ui/",
    );
    expect(
      patched["sap.ui5"].extends.extensions["sap.ui.controllerExtensions"][
        "sap.fe.templates.ListReport.ListReportController"
      ].controllerName,
    ).toBe("cap.companion.ui.HelpAnchor");
    expect(fs.existsSync(path.join(tmpRoot, "companion/app-help.yaml"))).toBe(
      true,
    );
  });

  it("inserts HelpAnchor.attach into an existing controller extension", async () => {
    const manifest = {
      "sap.app": {
        crossNavigation: {
          inbounds: {
            "books-display": {
              semanticObject: "Books",
              action: "display",
            },
          },
        },
      },
      "sap.ui5": {
        routing: {
          targets: {
            BooksList: { name: "sap.fe.templates.ListReport" },
          },
        },
        extends: {
          extensions: {
            "sap.ui.controllerExtensions": {
              "sap.fe.templates.ListReport.ListReportController": {
                controllerName: "books.ext.ListReportExt",
              },
            },
          },
        },
      },
    };
    const controllerDir = path.join(
      tmpRoot,
      "app/books/webapp/books/ext",
    );
    fs.mkdirSync(controllerDir, { recursive: true });
    fs.writeFileSync(
      path.join(controllerDir, "ListReportExt.js"),
      `sap.ui.define([], function () {
  "use strict";
  return {
    onInit: function () {},
  };
});
`,
      "utf8",
    );
    writeJson(path.join(tmpRoot, "package.json"), { cds: { companion: {} } });
    writeJson(
      path.join(tmpRoot, "app/books/webapp/manifest.json"),
      manifest,
    );

    const adder = new CompanionAdd();
    await adder.run();

    const controller = fs.readFileSync(
      path.join(controllerDir, "ListReportExt.js"),
      "utf8",
    );
    expect(controller).toContain("HelpAnchor.attach(this)");
  });
});
