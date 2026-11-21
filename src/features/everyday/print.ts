// Printing a generated document without a print route: the same HTML used for
// the on-screen preview is written into a hidden iframe and printed from there.
// The app chrome never enters the printout and no popup window is opened.

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : "&quot;",
  );
}

export function printHtml(title: string, bodyHtml: string, pageCss = "@page{margin:16mm}"): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }

  doc.open();
  doc.write(
    [
      '<!doctype html><html><head><meta charset="utf-8">',
      `<title>${escapeHtml(title)}</title>`,
      `<style>${pageCss}html,body{margin:0;padding:0;background:#fff;color:#111}`,
      "body{font-family:Helvetica,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}",
      "</style></head><body>",
      bodyHtml,
      "</body></html>",
    ].join(""),
  );
  doc.close();

  // document.write parses synchronously, so the document is ready right after
  // close(); the tick lets layout settle before the dialog reads it.
  setTimeout(() => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      setTimeout(() => frame.remove(), 1000);
    }
  }, 50);
}
