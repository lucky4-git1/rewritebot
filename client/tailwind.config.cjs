/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  corePlugins: {
    // Preserve RewriteBot's existing CSS reset and Bootstrap/custom layout tokens
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        background: "var(--rb-background)",
        foreground: "var(--rb-text)",
        primary: "var(--rb-primary)",
        accent: "var(--rb-accent)",
        surface: "var(--rb-surface)",
      },
    },
  },
  plugins: [],
};
