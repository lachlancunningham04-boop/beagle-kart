import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";

/** Leaves a small copy beside every page, script and style, so the server never has to make one. */
function squeezed(): Plugin {
  let out = "";
  return {
    name: "squeezed",
    apply: "build",
    configResolved: (config) => void (out = join(config.root, config.build.outDir)),
    closeBundle() {
      for (const name of readdirSync(out, { recursive: true, encoding: "utf8" })) {
        if (!/\.(js|css|html)$/.test(name)) continue;
        const whole = readFileSync(join(out, name));
        writeFileSync(join(out, `${name}.br`), brotliCompressSync(whole, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
        writeFileSync(join(out, `${name}.gz`), gzipSync(whole, { level: 9 }));
      }
    },
  };
}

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
    ...(mode === "single" ? { assetsInlineLimit: () => true, cssCodeSplit: false } : { rollupOptions: { input: ["index.html", "maker.html", "place.html"] } }),
  },
  // While developing, the race server is on its own port.
  server: { proxy: Object.fromEntries(["/towns", "/races", "/quick", "/featured"].map((path) => [path, "http://127.0.0.1:2567"])) },
  worker: { format: "es" },
  plugins: mode === "single" ? [oneFile()] : [squeezed()],
}));
