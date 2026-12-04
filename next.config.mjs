// `npm run build:example` sets NEXT_PUBLIC_HOSTED_EXAMPLE=true to export the
// browser-only sample example for GitHub Pages under /<repo>/try.
const hosted = process.env.NEXT_PUBLIC_HOSTED_EXAMPLE === "true";

/** @type {import('next').NextConfig} */
const nextConfig = hosted
  ? {
      output: "export",
      basePath: "/sfguide-shelfsight-retail-analytics/try",
      trailingSlash: true,
      images: { unoptimized: true },
      devIndicators: false,
    }
  : { devIndicators: false };

export default nextConfig;
