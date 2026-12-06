// Inlines CSS + bundled JS into one portable HTML file: ztfx-studio.html
//
// NOTE: every replace below uses a *function* replacer. A string replacer
// would interpret `$$`, `$&` and `$'` inside the bundled JS as replacement
// patterns — `$$` in our source (the query-all helper) collapsed to `$`,
// which silently broke the portable build. Function replacers take the text
// literally.

interface BunFileApi {
  text(): Promise<string>;
}

interface BunBuildOutput {
  text(): Promise<string>;
}

interface BunBuildResult {
  success: boolean;
  logs: unknown[];
  outputs: BunBuildOutput[];
}

interface BunApi {
  file(path: string): BunFileApi;
  build(options: {
    entrypoints: string[];
    target: "browser";
    format: "iife";
    minify: boolean;
  }): Promise<BunBuildResult>;
  write(path: string, data: string): Promise<number>;
}

interface ProcessApi {
  exit(code?: number): never;
}

const bun = Bun as unknown as BunApi;
const processApi = process as unknown as ProcessApi;
const root = (import.meta as ImportMeta & { dir: string }).dir;

const cssFiles = ["src/styles/base.css", "src/styles/editor.css", "src/styles/skins.css"];
let css = "";
for (const file of cssFiles) css += `\n/* ${file} */\n` + (await bun.file(`${root}/${file}`).text());

const build = await bun.build({
  entrypoints: [`${root}/src/js/app.js`],
  target: "browser",
  format: "iife",
  minify: false,
});
if (!build.success) {
  for (const log of build.logs) console.error(log);
  processApi.exit(1);
}
const js = await build.outputs[0].text();

let html = await bun.file(`${root}/index.html`).text();
html = html
  .replace(/<link rel="stylesheet" href="src\/styles\/base\.css">\n?/, () => `<style>${css}</style>\n`)
  .replace(/<link rel="stylesheet" href="src\/styles\/editor\.css">\n?/, () => "")
  .replace(/<link rel="stylesheet" href="src\/styles\/skins\.css">\n?/, () => "")
  .replace(/<script type="module" src="src\/js\/app\.js"><\/script>/, () => `<script>${js}</script>`);

// Guard against a silent regression: the bundle must keep `$$` intact and
// must not leave external references to the modular sources.
const problems: string[] = [];
if (!html.includes("$$(")) problems.push("`$$` helper is missing from the inlined JS (replacement mangling)");
if (html.includes('src="src/js/app.js"')) problems.push("script tag was not inlined");
if (html.includes('href="src/styles/')) problems.push("stylesheet link was not inlined");
if ((html.match(/<style>/g) ?? []).length !== 1) problems.push("expected exactly one inline <style> block");
if (problems.length) {
  console.error("Single-file build failed its own checks:\n- " + problems.join("\n- "));
  processApi.exit(1);
}

await bun.write(`${root}/ztfx-studio.html`, html);
console.log(`Wrote ztfx-studio.html (${(html.length / 1024).toFixed(0)} KB)`);
