interface BunFile extends Blob {
  exists(): Promise<boolean>;
}

declare const Bun: {
  serve(options: {
    port: number;
    hostname: string;
    fetch(req: Request): Response | Promise<Response>;
  }): unknown;
  file(path: string): BunFile;
};

const root = process.cwd();

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};

Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    if (path === "/classic") path = "/ztfx.html";
    const file = Bun.file(root + path);
    if (!(await file.exists())) {
      const fallback = Bun.file(root + "/index.html");
      if (await fallback.exists()) return new Response(fallback, { headers: { "content-type": types[".html"] } });
      return new Response("Not found", { status: 404 });
    }
    return new Response(file, {
      headers: {
        "content-type": types[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream",
        "cache-control": "no-cache",
      },
    });
  },
});

console.log(`ZT FX Studio on http://localhost:${process.env.PORT ?? 3000}`);
