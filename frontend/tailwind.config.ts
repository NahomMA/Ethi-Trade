import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ethiopian: {
          green: '#078930',
          yellow: '#FCDD09',
          red: '#DA121A',
        },
      },
    },
  },
  plugins: [],
}
export default config
