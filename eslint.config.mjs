import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname
});

const globalIgnores = [".next/**", "node_modules/**", "dist/**", "coverage/**", "next-env.d.ts"];

const config = [
  {
    ignores: globalIgnores
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-empty-object-type": "off"
    },
    ignores: globalIgnores
  }
];

export default config;
