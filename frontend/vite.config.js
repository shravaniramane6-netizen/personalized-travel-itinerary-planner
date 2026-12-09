import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API base comes from the environment so the same build works against
// localhost, a Render URL, or any other host.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
})
