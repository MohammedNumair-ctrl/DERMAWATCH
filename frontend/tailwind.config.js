/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#087F8C",
          dark: "#066670",
          light: "#E6F4F5",
        },
        navy: {
          DEFAULT: "#142D42",
          light: "#1E3F5B",
        },
        surface: "#FFFFFF",
        canvas: "#F6F9FA",
        mint: "#DDF4EC",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(20, 45, 66, 0.05), 0 1px 2px -1px rgba(20, 45, 66, 0.04)",
        elevated: "0 10px 25px -5px rgba(20, 45, 66, 0.08), 0 8px 10px -6px rgba(20, 45, 66, 0.04)",
      },
    },
  },
  plugins: [],
};
