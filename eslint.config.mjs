import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prisma client output — not hand-written source
    "src/generated/**",
    // PDF reader worker, copied from pdfjs-dist at install/build time
    "public/pdf.worker.min.mjs",
  ]),
  {
    rules: {
      // Fetch-on-mount and hydration gates commonly set state in effects;
      // keep as warn so real issues stay visible without failing CI.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
