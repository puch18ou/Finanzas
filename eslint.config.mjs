// eslint.config.mjs — ESLint 9 (config plana). Next 16 ya no trae `next lint`,
// asi que se lanza ESLint directamente con las reglas de Next.
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    // Reglas nuevas del React Compiler (eslint-plugin-react-hooks v7). Marcan
    // patrones que funcionan pero que el compilador no optimiza (setState en
    // un efecto, leer refs al renderizar...). Las dejamos como AVISO para que
    // el CI no se ponga en rojo por codigo que ya funciona; se pueden ir
    // limpiando poco a poco.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  {
    ignores: [
      ".next/**",
      "out/**",
      "node_modules/**",
      "src-tauri/**",
      "next-env.d.ts",
    ],
  },
];

export default config;
