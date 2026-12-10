// Captures the rendered invitation design (same DOM/CSS as the preview) and
// wraps it in a single-page PDF sized to the image.
async function waitForAssets(node: HTMLElement) {
  await document.fonts.ready;
  const imgs = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      img.loading = "eager";
      if (!img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
      try { await img.decode(); } catch { /* broken image stays as rendered */ }
    }),
  );
}

// Browsers block reading cross-origin stylesheet rules, so web fonts are
// fetched and inlined here; otherwise some browsers export fallback fonts.
async function fontEmbedCss(): Promise<string | undefined> {
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]'));
  if (!links.length) return undefined;
  const toData = async (url: string) => {
    const blob = await (await fetch(url)).blob();
    return await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(blob); });
  };
  try {
    const parts = await Promise.all(links.map(async (l) => {
      const css = await (await fetch(l.href)).text();
      const faces = css.split("}").map((b) => b + "}").filter((b) => /\/\* latin(-ext)? \*\//.test(b));
      return (await Promise.all(faces.map(async (face) => {
        const m = face.match(/url\((https:[^)]+)\)/);
        return m?.[1] ? face.replace(m[1], await toData(m[1])) : face;
      }))).join("\n");
    }));
    return parts.join("\n");
  } catch {
    return undefined;
  }
}

export async function captureInvitationPdf(node: HTMLElement): Promise<Blob> {
  await waitForAssets(node);
  const { toPng } = await import("html-to-image");
  const fontCss = await fontEmbedCss();
  const opts = { pixelRatio: 2, cacheBust: false, width: node.offsetWidth, height: node.scrollHeight, ...(fontCss ? { fontEmbedCSS: fontCss } : {}) };
  // First pass warms the embedded image/font cache (Safari often drops images on the first run).
  await toPng(node, opts);
  const png = await toPng(node, opts);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(png);
  const w = node.offsetWidth * 0.75;
  const h = node.scrollHeight * 0.75;
  const page = doc.addPage([w, h]);
  page.drawImage(img, { x: 0, y: 0, width: w, height: h });
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
