const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Self-hosted, read-only MCP for your Genshin Impact account data.">
  <title>TeyvatMCP · Morozhenko</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, sans-serif; background: #10191c; color: #edf5f2; }
    body { margin: 0; }
    main, footer { box-sizing: border-box; max-width: 62rem; margin: auto; padding: 2rem clamp(1.25rem, 6vw, 4rem); }
    main { padding-block-start: clamp(4rem, 12vw, 8rem); }
    h1 { margin: 0; font-size: clamp(3rem, 11vw, 7rem); line-height: 1.05; letter-spacing: -.07em; }
    p { max-width: 42rem; line-height: 1.65; }
    .intro { font-size: clamp(1.15rem, 3vw, 1.5rem); color: #b6d2c8; }
    nav { display: flex; flex-wrap: wrap; gap: .75rem; margin: 2rem 0 3rem; }
    nav a { border: 1px solid #6f9c8b; border-radius: .45rem; padding: .65rem 1rem; text-decoration: none; }
    a { color: #a4ead2; }
    a:hover, a:focus-visible { text-decoration: underline; }
    section, footer { border-top: 1px solid #36534d; }
    footer { color: #b6d2c8; font-size: .9rem; }
  </style>
</head>
<body>
  <main>
    <h1>TeyvatMCP</h1>
    <p class="intro">Bring your Genshin Impact account data into an MCP client you trust.</p>
    <nav aria-label="Project links">
      <a href="https://github.com/morozhenko-apps/TeyvatMCP#readme">Repository and setup</a>
      <a href="https://buymeacoffee.com/morozhen_ko">Support the project</a>
    </nav>
    <section>
      <h2>Account reads</h2>
      <p>View your roster, character builds, daily status, account stats, and exploration. Run your own instance and authorize access for one owner.</p>
    </section>
  </main>
  <footer>Built by <a href="https://morozhenko.com/">Morozhenko</a>. An unofficial project independent of HoYoverse.</footer>
</body>
</html>`;

export function projectPage(request: Request): Response {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  return new Response(request.method === "HEAD" ? null : page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
