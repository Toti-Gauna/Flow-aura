import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // eslint-config-next ya registra los plugins react, react-hooks, import y jsx-a11y.
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Una tira con scroll horizontal sin controles adentro se enfoca entera (role="region"
      // con nombre) para recorrerla con el teclado, como pide axe (scrollable-region-focusable).
      "jsx-a11y/no-noninteractive-tabindex": [
        "error",
        { tags: [], roles: ["tabpanel", "region"], allowExpressionValues: true },
      ],
      "import/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", ["parent", "sibling", "index"]],
          pathGroups: [{ pattern: "@/**", group: "internal" }],
          pathGroupsExcludedImportTypes: ["builtin"],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // Los links y el router de la app llevan el idioma (docs/I18N.md).
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message: "Usá Link de @/components/i18n/link (respeta el idioma).",
            },
            {
              name: "next/navigation",
              importNames: ["useRouter", "usePathname"],
              message: "Usá @/components/i18n/navigation (respeta el idioma).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["components/i18n/**"],
    rules: { "no-restricted-imports": "off" },
  },
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "storybook-static/**",
    "services/realtime/dist/**",
    "lib/db/generated/**",
    // Runtime de MediaPipe copiado en postinstall (scripts/copy-mediapipe.mjs).
    "public/mediapipe/**",
    // Modelos de face-api copiados en postinstall (scripts/copy-face-models.mjs).
    "public/face-models/**",
    // Tráilers: paquete npm aparte (Remotion) y scripts de captura (docs/trailer/README.md).
    "docs/trailer/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
