const {
  parseEncodedQuery,
  parseContextId,
} = require("../../dist/http/encoded-query");

describe("encoded-query", () => {
  it("parses percent-encoded JSON catalogue query", () => {
    const q = {
      locale: "en-US",
      appUrl: "Books-display",
      product: "CAP_BOOKSHOP",
    };
    const url = `/.catalogue?${encodeURIComponent(JSON.stringify(q))}`;
    expect(parseEncodedQuery(url)).toEqual(q);
  });

  it("rejects malformed JSON", () => {
    expect(() => parseEncodedQuery("/.catalogue?%7Bbad")).toThrow(
      /invalid JSON/,
    );
  });

  it("parses context id", () => {
    const url = `/.context?${encodeURIComponent(JSON.stringify({ id: "books-list-help" }))}`;
    expect(parseContextId(url)).toBe("books-list-help");
  });
});
