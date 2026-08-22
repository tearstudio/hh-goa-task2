import typography from "@tailwindcss/typography";

export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#F7F8FA",
        ink: "#14171F",
        surface: "#FFFFFF",
        border: "#E4E7EC",
        "flow-gradient": "linear-gradient(135deg, #FF7A45, #3D5AFE)",
        success: "#1FAA59",
        alert: "#E5484D",
        pending: "#F5A524",
        muted: "#6B7280",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        serif: ["'Space Grotesk'", "serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [typography],
} satisfies Config;