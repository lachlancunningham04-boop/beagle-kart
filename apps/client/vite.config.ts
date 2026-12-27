import { defineConfig, type Plugin } from "vite";

/** `--mode single`: the whole game in one HTML file, for sending to someone as a page. */
function oneFile(): Plugin {
  return {
    name: "one-file",
    enforce: "post",
    generateBundle(_, bundle) {
      let script = "";
      let style = "";
      for (const [name, file] of Object.entries(bundle)) {
        if (name === "index.html") continue;
        if (file.type === "chunk") script += file.code;
        else if (name.endsWith(".css")) style += file.source;
        delete bundle[name];
      }
      const page = bundle["index.html"];
      if (page?.type !== "asset") throw new Error("no index.html in the build");
      const html = String(page.source);
      const title = /<title>.*?<\/title>/.exec(html)![0];
      const body = /<body>([\s\S]*)<\/body>/.exec(html)![1]!;
      const code = script.replaceAll("</script", "<\\/script");
      page.source = `${title}\n<style>${style}</style>\n${body.trim()}\n<script type="module">${code}</script>\n`;
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: "./",
  build: {
    target: "es2022",
    outDir: mode === "single" ? "dist-single" : "dist",
    chunkSizeWarningLimit: 900,
    ...(mode === "single" ? { assetsInlineLimit: () => true, cssCodeSplit: false } : { rollupOptions: { input: ["index.html", "maker.html"] } }),
  },
  // While developing, the race server is on its own port.
  server: { proxy: { "/towns": "http://127.0.0.1:2567", "/races": "http://127.0.0.1:2567" } },
  worker: { format: "es" },
  plugins: mode === "single" ? [oneFile()] : [],
}));
