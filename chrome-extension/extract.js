// Injected after vendor/Readability.js. The IIFE's return value is what
// chrome.scripting.executeScript({files:[...]}) hands back (completion value of last file).
(() => {
  try {
    const docClone = document.cloneNode(true);
    const article = new Readability(docClone).parse();
    return {
      ok: true,
      title: (article && article.title) || document.title || "untitled",
      content: (article && article.content) || "",
      byline: (article && article.byline) || "",
      siteName: (article && article.siteName) || "",
      excerpt: (article && article.excerpt) || "",
      url: location.href
    };
  } catch (e) {
    // Fallback: hand back raw body so the clip still captures something.
    return {
      ok: false,
      error: String(e),
      title: document.title || "untitled",
      content: (document.body && document.body.innerHTML) || "",
      url: location.href
    };
  }
})();
