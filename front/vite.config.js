import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";

const envDir = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "");
  return {
    envDir,
    server: {
      host: "127.0.0.1",
      proxy: {
        "/posts": env.VITE_API_PROXY_TARGET ?? "http://127.0.0.1:5000",
      },
    },
  };
});
