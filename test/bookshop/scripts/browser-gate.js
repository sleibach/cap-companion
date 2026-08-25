#!/usr/bin/env node
"use strict";

const frameworkPath = process.env.CAP_COMPANION_FRAMEWORK_PATH;
if (!frameworkPath) {
  console.log(
    "skip browser gate — set CAP_COMPANION_FRAMEWORK_PATH (npm run dev:help sets it via prepare-framework)",
  );
  process.exit(0);
}

console.log("Framework path:", frameworkPath);
console.log("Run: npm run diagnose:cmp4 -- --base http://localhost:4005");
console.log("Then open /$launchpad → Books → Help and confirm CMP4 Help Topics sidebar.");
process.exit(0);
