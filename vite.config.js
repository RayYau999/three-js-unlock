import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      input: ['index.html', 'elevator.html', 'temple.html', 'library.html'].map((page) => fileURLToPath(new URL(page, import.meta.url))),
    },
  },
});
