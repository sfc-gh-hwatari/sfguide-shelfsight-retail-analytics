// True in the static GitHub Pages build (`npm run build:example`). That build has
// no server, so every screen reads the bundled sample data in the browser.
export const HOSTED_EXAMPLE = process.env.NEXT_PUBLIC_HOSTED_EXAMPLE === "true";
// Prefix for files in public/ (the hosted build is served under /<repo>/try).
export const BASE_PATH = HOSTED_EXAMPLE ? "/sfguide-shelfsight-retail-analytics/try" : "";
export const REPO = "https://github.com/sfc-gh-hwatari/sfguide-shelfsight-retail-analytics";
export const PACK_PAGE = "https://sfc-gh-hwatari.github.io/sfguide-shelfsight-retail-analytics/";
