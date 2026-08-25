export interface WhenCondition {
  urlContains?: string;
  elementVisible?: string;
  after?: string;
  before?: string;
  api?: Record<string, string | boolean>;
}

/** Help4 OR-of-AND groups as JSON string for macro/entity `conditions`. */
export function compileWhen(when?: WhenCondition): string | undefined {
  if (!when) return undefined;
  const group: Array<Record<string, unknown>> = [];

  if (when.urlContains) {
    group.push({
      c: "system_url",
      v: when.urlContains,
      o: "CT",
      subtype: "",
    });
  }
  if (when.elementVisible) {
    group.push({
      c: "system_element",
      v: when.elementVisible,
      o: "VIS",
      subtype: "",
      anchor: when.elementVisible,
    });
  }
  if (when.after) {
    group.push({ c: "system_date", o: "AFTR", date1: when.after });
  }
  if (when.before) {
    group.push({ c: "system_date", o: "BFOR", date1: when.before });
  }
  if (when.api) {
    for (const [name, value] of Object.entries(when.api)) {
      group.push({ c: name, v: value, o: "EQ" });
    }
  }

  if (!group.length) return undefined;
  return JSON.stringify([group]);
}
