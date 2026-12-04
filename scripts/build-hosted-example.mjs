// Builds the browser-only sample example and places it in docs/try for GitHub Pages.
//   npm run build:example
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

if (!existsSync("public/data/tx.bin")) {
  console.log("public/data is missing; generating the sample data first");
  execSync("node scripts/generate-data.mjs", { stdio: "inherit" });
}
rmSync("out", { recursive: true, force: true });
execSync("npx next build", { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_HOSTED_EXAMPLE: "true" } });
rmSync("docs/try", { recursive: true, force: true });
mkdirSync("docs", { recursive: true });
cpSync("out", "docs/try", { recursive: true });
writeFileSync("docs/.nojekyll", "");
console.log("docs/try is ready. Preview: npx serve docs -l 4173, then open http://localhost:4173/sfguide-shelfsight-retail-analytics/try/ (see README)");
