const config = {
  "*.{ts,tsx,js,jsx,mjs,cjs}": ["prettier --write", "eslint --fix --max-warnings=0"],
  "*.{json,md,mdx,css,yml,yaml}": ["prettier --write"],
};

export default config;
