/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#e9e4dc",
        ink: "#262220",
        seal: "#a6392c",
        jade: "#4b6b57",
        gold: "#ad8a46",
      },
    },
  },
  plugins: [],
};
