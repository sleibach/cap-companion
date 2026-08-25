/* eslint-env browser */
/* global sap */
sap.ui.define(
  ["sap/ui/core/mvc/ControllerExtension", "sap/ui/core/Element"],
  function (ControllerExtension, Element) {
    "use strict";

    var STAMPED_KEY = "capCompanionHelpId";

    function stamp(ctrl, helpId) {
      if (ctrl && !ctrl.isDestroyed?.()) {
        ctrl.data("help-id", helpId, true);
        ctrl.data(STAMPED_KEY, helpId, false);
      }
    }

    function clearStamps(view) {
      view.findAggregatedObjects(true, function (ctrl) {
        var stamped = ctrl.data && ctrl.data(STAMPED_KEY);
        if (!stamped) return;
        ctrl.data("help-id", null, true);
        ctrl.data(STAMPED_KEY, null);
      });
    }

    function findFirst(view, predicate) {
      var found;
      view.findAggregatedObjects(true, function (ctrl) {
        if (!found && predicate(ctrl)) found = ctrl;
      });
      return found;
    }

    function idContains(ctrl, fragment) {
      return ctrl.getId().indexOf(fragment) >= 0;
    }

    function propertyFromControl(ctrl) {
      var binding = ctrl.getBinding && ctrl.getBinding("value");
      if (binding && binding.getPath) {
        var path = binding.getPath();
        var match = path.match(/\/(\w+)$/);
        if (match) return match[1];
      }
      var parts = ctrl.getId().split("::");
      return parts[parts.length - 1];
    }

    function findFilterBar(view) {
      return findFirst(view, function (ctrl) {
        return (
          (ctrl.isA &&
            ctrl.isA("sap.fe.macros.controls.FilterBar")) ||
          idContains(ctrl, "fe::FilterBar")
        );
      });
    }

    function findTable(view) {
      return findFirst(view, function (ctrl) {
        return (
          (ctrl.isA && ctrl.isA("sap.fe.macros.Table")) ||
          idContains(ctrl, "fe::table::")
        );
      });
    }

    function resolveTarget(view, target) {
      var kind = target.fe.kind;
      var prop = target.fe.property;

      switch (kind) {
        case "search": {
          var filterBar = findFilterBar(view);
          if (filterBar && filterBar.getSearch) {
            var searchId = filterBar.getSearch();
            if (searchId) return Element.getElementById(searchId);
          }
          return findFirst(view, function (ctrl) {
            return ctrl.isA && ctrl.isA("sap.m.SearchField");
          });
        }
        case "go": {
          var bar = findFilterBar(view);
          if (!bar) return null;
          return findFirst(bar, function (ctrl) {
            if (!ctrl.isA || !ctrl.isA("sap.m.Button")) return false;
            return (
              idContains(ctrl, "btnGo") ||
              idContains(ctrl, "btnSearch") ||
              (ctrl.getText && ctrl.getText() === "Go")
            );
          });
        }
        case "filterField": {
          var fb = findFilterBar(view);
          if (!fb || !prop) return null;
          return findFirst(fb, function (ctrl) {
            if (!ctrl.isA || !ctrl.isA("sap.ui.mdc.FilterField")) return false;
            return propertyFromControl(ctrl) === prop || idContains(ctrl, prop);
          });
        }
        case "table":
          return findTable(view);
        case "column": {
          var table = findTable(view);
          if (!table || !prop) return table;
          return (
            findFirst(table, function (ctrl) {
              if (
                !ctrl.isA ||
                (!ctrl.isA("sap.m.Column") &&
                  !ctrl.isA("sap.ui.table.Column") &&
                  !idContains(ctrl, "Column"))
              ) {
                return false;
              }
              return (
                propertyFromControl(ctrl) === prop || idContains(ctrl, prop)
              );
            }) || table
          );
        }
        case "title":
          return (
            findFirst(view, function (ctrl) {
              return ctrl.isA && ctrl.isA("sap.f.DynamicPageTitle");
            }) ||
            findFirst(view, function (ctrl) {
              return idContains(ctrl, "DynamicPageTitle");
            })
          );
        case "row": {
          var tbl = findTable(view);
          if (!tbl) return null;
          return findFirst(tbl, function (ctrl) {
            if (
              !ctrl.isA ||
              (!ctrl.isA("sap.m.ColumnListItem") &&
                !ctrl.isA("sap.ui.table.Row"))
            ) {
              return false;
            }
            var dom = ctrl.getDomRef && ctrl.getDomRef();
            return dom && dom.offsetWidth > 0;
          });
        }
        case "field":
          if (!prop) return null;
          return findFirst(view, function (ctrl) {
            if (!ctrl.isA) return false;
            if (
              !ctrl.isA("sap.ui.mdc.Field") &&
              !ctrl.isA("sap.fe.macros.Field") &&
              !ctrl.isA("sap.ui.comp.smartfield.SmartField")
            ) {
              return false;
            }
            return propertyFromControl(ctrl) === prop || idContains(ctrl, prop);
          });
        default:
          return null;
      }
    }

    function readCompanionConfig(base) {
      var appComponent = base.getAppComponent && base.getAppComponent();
      var manifest = appComponent && appComponent.getManifestEntry("sap.ui5");
      var cfg = (manifest && manifest.capCompanion) || {};
      return {
        basePath: cfg.basePath || "/$companion",
        workarea: cfg.workarea || "default",
      };
    }

    function resolveAppUrl(base) {
      var appComponent = base.getAppComponent && base.getAppComponent();
      var manifest = appComponent && appComponent.getManifestEntry("sap.app");
      var inbounds =
        manifest &&
        manifest.crossNavigation &&
        manifest.crossNavigation.inbounds;
      if (inbounds) {
        var keys = Object.keys(inbounds);
        if (keys.length === 1) {
          var inbound = inbounds[keys[0]];
          if (inbound.semanticObject && inbound.action) {
            return inbound.semanticObject + "-" + inbound.action;
          }
          return keys[0];
        }
      }
      var hash = window.location.hash || "";
      var match = hash.match(/#([^?&/]+)/);
      return match ? decodeURIComponent(match[1]) : "";
    }

    var HelpAnchor = ControllerExtension.extend("cap.companion.ui.HelpAnchor", {
      override: {
        onInit: function () {
          HelpAnchor.attach(this);
        },
      },
    });

    function applyDemoRoleCondition() {
      try {
        var params = new URLSearchParams(window.location.search);
        var role = params.get("companionRole");
        if (!role || !window.Help4) return;
        var ctrl = window.Help4.getController && window.Help4.getController();
        if (!ctrl) return;
        var svc = ctrl.getService && ctrl.getService("condition");
        if (svc && svc.setCondition) svc.setCondition("demoRole", role);
      } catch (e) {
        /* playback-only */
      }
    }

    HelpAnchor.attach = function (extension) {
      var base = extension.base;
      if (!base || !base.pageReady || !base.getView) return;
      if (extension._capCompanionPageReady) {
        base.pageReady.detachEvent("pageReady", extension._capCompanionPageReady);
      }
      var fn = function () {
        HelpAnchor.applyTargets(extension);
      };
      extension._capCompanionPageReady = fn;
      base.pageReady.attachEvent("pageReady", fn);
      setTimeout(fn, 0);
      setTimeout(applyDemoRoleCondition, 500);
      setTimeout(applyDemoRoleCondition, 2000);
    };

    HelpAnchor.applyTargets = function (extension) {
      var base = extension.base;
      var view = base.getView();
      if (!view) return;

      var appUrl = resolveAppUrl(base);
      if (!appUrl) return;

      var cfg = readCompanionConfig(base);
      var url =
        cfg.basePath +
        "/pub/" +
        encodeURIComponent(cfg.workarea) +
        "/.targets?appUrl=" +
        encodeURIComponent(appUrl);

      fetch(url)
        .then(function (response) {
          return response.json();
        })
        .then(function (payload) {
          clearStamps(view);
          var targets = payload.targets || [];
          var retries = 0;
          var maxRetries = 8;

          function applyStamps() {
            var pending = false;
            targets.forEach(function (target) {
              var ctrl = resolveTarget(view, target);
              if (ctrl) {
                stamp(ctrl, target.helpId);
              } else {
                pending = true;
              }
            });
            if (pending && retries < maxRetries) {
              retries += 1;
              setTimeout(applyStamps, 200 * retries);
            }
          }

          applyStamps();
        })
        .catch(function () {
          /* playback-only */
        });
    };

    return HelpAnchor;
  },
);
