import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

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
		    // Vendored HeroUI reference docs, not project source:
		    ".heroui-docs/**",
		    // Node test shim used by `npm run test:admin`.
		    "db/server-only-stub.cjs",
		  ]),
]);

export default eslintConfig;
