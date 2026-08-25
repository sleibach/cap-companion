const path = require("path");
const cds = require("@sap/cds");

const BOOKSHOP = path.join(__dirname, "app");
const cdsTest = cds.test(BOOKSHOP);

function catalogueQuery(overrides = {}) {
  const q = {
    locale: "en-US",
    appUrl: "Books-display",
    product: "CAP_BOOKSHOP",
    version: "1.0",
    ...overrides,
  };
  return encodeURIComponent(JSON.stringify(q));
}

describe("cap-companion integration — bookshop", () => {
  it("returns catalogue projects for matching screen", async () => {
    const { data, status } = await cdsTest.GET(
      `/$companion/pub/bookshop/.catalogue?${catalogueQuery()}`,
    );
    expect(status).toBe(200);
    expect(data.response).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "books-list-help", contextType: "HELP" }),
        expect.objectContaining({ id: "books-list-tour", contextType: "TOUR" }),
      ]),
    );
    expect(data.status).toBeUndefined();
  });

  it("returns help on Shell-home", async () => {
    const { data } = await cdsTest.GET(
      `/$companion/pub/bookshop/.catalogue?${catalogueQuery({ appUrl: "Shell-home" })}`,
    );
    expect(data.response).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "shell-home-help", contextType: "HELP" }),
      ]),
    );
  });

  it("returns empty catalogue for unknown screen", async () => {
    const { data } = await cdsTest.GET(
      `/$companion/pub/bookshop/.catalogue?${catalogueQuery({ appUrl: "Missing" })}`,
    );
    expect(data.response).toEqual([]);
  });

  it("returns FE targets for a screen", async () => {
    const { data, status } = await cdsTest.GET(
      "/$companion/pub/bookshop/.targets?appUrl=Books-display",
    );
    expect(status).toBe(200);
    expect(data.targets).toEqual(
      expect.arrayContaining([
        { helpId: "books-search", fe: { kind: "search" } },
      ]),
    );
  });

  it("returns 400 for malformed catalogue query", async () => {
    await expect(
      cdsTest.GET("/$companion/pub/bookshop/.catalogue?%7Bbad"),
    ).rejects.toThrow(/400/);
  });

  it("returns context payload with three keys", async () => {
    const q = encodeURIComponent(JSON.stringify({ id: "books-list-help" }));
    const { data, status } = await cdsTest.GET(
      `/$companion/pub/bookshop/.context?${q}`,
    );
    expect(status).toBe(200);
    const entry = data.response[0];
    expect(Object.keys(entry)).toHaveLength(3);
    expect(entry["books-list-help/context.type"]).toBe("HELP");
    expect(entry["books-list-help/lesson.js"].tourstops).toBeDefined();
  });

  it("returns 404 for unknown project id", async () => {
    const q = encodeURIComponent(JSON.stringify({ id: "missing" }));
    await expect(
      cdsTest.GET(`/$companion/pub/bookshop/.context?${q}`),
    ).rejects.toThrow(/404/);
  });

  it("serves companion media", async () => {
    const { status, data } = await cdsTest.GET(
      "/$companion/media/walkthrough.html",
    );
    expect(status).toBe(200);
    expect(data).toContain("Books walkthrough");
  });

  it("serves companion UI modules", async () => {
    const { status, data } = await cdsTest.GET(
      "/$companion/ui/HelpAnchor.controller.js",
    );
    expect(status).toBe(200);
    expect(data).toContain("cap.companion.ui.HelpAnchor");
  });

  it("sets no-cache on catalogue responses", async () => {
    const res = await cdsTest.GET(
      `/$companion/pub/bookshop/.catalogue?${catalogueQuery()}`,
    );
    expect(res.headers["cache-control"]).toMatch(/no-store/);
  });
});
