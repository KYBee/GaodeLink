import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const ignores = {
  ignores: ["coverage/**", "node_modules/**"],
};

const config = [...nextCoreWebVitals, ignores];

export default config;
