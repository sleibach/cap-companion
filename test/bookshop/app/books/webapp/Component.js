sap.ui.define(["sap/fe/core/AppComponent"], function (AppComponent) {
  "use strict";

  sap.ui.loader.config({
    paths: {
      "cap/companion/ui": "/$companion/ui/",
    },
  });

  return AppComponent.extend("books.Component", {
    metadata: { manifest: "json" },
  });
});
