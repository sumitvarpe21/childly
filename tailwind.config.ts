import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        childly: {
          cream: "#FFFBF2",
          warm: "#FEF3C7",
          amber: "#F59E0B",
          saffron: "#D97706",
          sage: "#10B981",
          forest: "#047857",
          indigo: "#4F46E5",
          ink: "#1E1B18",
        },
      },
    },
  },
  plugins: [],
};
export default config;
