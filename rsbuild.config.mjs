import path from "node:path";
import { defineConfig } from "@rsbuild/core";

export default defineConfig({
  source: {
    entry: {
      "service-worker": {
        html: false,
        import: "./src/background/service-worker.js",
      },
      popup: "./src/popup/popup.js",
      gomer: {
        html: false,
        import: "./src/services/gomer/index.js",
      },
      sf: {
        html: false,
        import: "./src/services/sf/index.js",
      },
      lisa: {
        html: false,
        import: "./src/services/lisa/index.js",
      },
      krusty: {
        html: false,
        import: "./src/services/krusty/index.js",
      },
      akin: {
        html: false,
        import: "./src/services/akin/index.js",
      },
    },
  },

  output: {
    filename: {
      js: "[name].js",
    },
  },

  html: {
    template: "./src/popup/popup.html",
    output: "popup.html",
  },

  performance: {
    chunkSplit: {
      strategy: "all-in-one",
    },
  },
  resolve: {
    alias: {
      "@utils": path.resolve(__dirname, "src/utils"),
      "@services": path.resolve(__dirname, "src/services"),
    },
  },
});
