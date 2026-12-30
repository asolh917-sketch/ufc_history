(() => {
  const imageSelector = "img[data-fighter-name]";
  const memoryCache = new Map();
  const STORAGE_PREFIX = "titleArchivePortrait:v3:";
  let localManifestPromise;

  const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  function getLocalManifest() {
    if (!localManifestPromise) {
      localManifestPromise = fetch("/images/fighters/manifest.json", { cache: "no-cache" })
        .then((response) => response.ok ? response.json() : { portraits: {} })
        .catch(() => ({ portraits: {} }));
    }
    return localManifestPromise;
  }

  async function localPortrait(name) {
    const manifest = await getLocalManifest();
    return manifest.portraits?.[normalize(name)] || null;
  }

  async function requestPageImage(name) {
    const params = new URLSearchParams({
      action: "query", format: "json", prop: "pageimages|info", inprop: "url",
      titles: name, redirects: "1", piprop: "thumbnail", pithumbsize: "720", origin: "*"
    });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { credentials: "omit", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Wikimedia lookup returned ${response.status}`);
    const data = await response.json();
    const page = Object.values(data.query?.pages || {})[0];
    if (page?.thumbnail?.source) return { url: page.thumbnail.source, source: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}` };
    return null;
  }

  async function searchExactPageImage(name) {
    const params = new URLSearchParams({
      action: "query", format: "json", generator: "search", gsrsearch: `"${name}" UFC fighter`,
      gsrnamespace: "0", gsrlimit: "8", prop: "pageimages|info", inprop: "url", piprop: "thumbnail", pithumbsize: "720", origin: "*"
    });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { credentials: "omit", headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const data = await response.json();
    const pages = Object.values(data.query?.pages || {});
    const normalized = normalize(name);
    const exact = pages.find((page) => page.thumbnail?.source && normalize(page.title) === normalized);
    return exact ? { url: exact.thumbnail.source, source: exact.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(exact.title.replace(/ /g, "_"))}` } : null;
  }

  async function findPortrait(name) {
    if (memoryCache.has(name)) return memoryCache.get(name);
    const local = await localPortrait(name);
    if (local?.url) {
      const result = { url: local.url, source: local.sourcePage || "Wikimedia Commons", credit: local.attribution || "" };
      memoryCache.set(name, result);
      return result;
    }

    try {
      const saved = localStorage.getItem(`${STORAGE_PREFIX}${name}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.url) {
          memoryCache.set(name, parsed);
          return parsed;
        }
      }
    } catch { /* Private browsing or storage disabled: continue without cache. */ }

    let result = await requestPageImage(name);
    if (!result) result = await searchExactPageImage(name);
    memoryCache.set(name, result);
    try { if (result) localStorage.setItem(`${STORAGE_PREFIX}${name}`, JSON.stringify(result)); } catch { /* Cache is optional. */ }
    return result;
  }

  function revealImage(image, portrait) {
    image.classList.add("is-loaded");
    const parent = image.parentElement;
    parent?.classList.remove("photo-fallback");
    if (portrait?.source) image.dataset.portraitSource = portrait.source;
    if (portrait?.credit) image.dataset.portraitCredit = portrait.credit;

    const source = image.dataset.portraitSource || image.dataset.photoSource || "";
    if (!source || image.closest(".fight-avatar-wrap") || !parent) return;
    if (parent.querySelector(":scope > .portrait-credit")) return;

    const isInsideCardLink = Boolean(image.closest("a"));
    const credit = document.createElement(isInsideCardLink ? "span" : "a");
    credit.className = "portrait-credit";
    credit.textContent = "PHOTO SOURCE ↗";
    const attribution = image.dataset.portraitCredit || image.dataset.photoCredit || "";
    credit.title = attribution ? `Credit: ${attribution}. Source: ${source}` : source;
    if (!isInsideCardLink) {
      credit.href = source;
      credit.target = "_blank";
      credit.rel = "noopener noreferrer";
    }
    parent.appendChild(credit);
  }

  function useFallback(image) {
    image.removeAttribute("src");
    image.classList.remove("is-loaded");
    image.parentElement?.classList.add("photo-fallback");
  }

  async function loadPortrait(image) {
    if (image.dataset.portraitAttempted === "true") return;
    image.dataset.portraitAttempted = "true";
    const name = image.dataset.fighterName;
    if (!name) return useFallback(image);
    try {
      const local = await localPortrait(name);
      if (local?.url) {
        const portrait = { url: local.url, source: local.sourcePage || "Wikimedia Commons", credit: local.attribution || "" };
        image.addEventListener("load", () => revealImage(image, portrait), { once: true });
        image.addEventListener("error", () => useFallback(image), { once: true });
        image.src = portrait.url;
        if (image.complete && image.naturalWidth > 0) revealImage(image, portrait);
        return;
      }
      if (image.getAttribute("src")) {
        if (!image.complete) return; // Let the already-specified image finish first.
        if (image.naturalWidth > 0) return revealImage(image);
      }
      const portrait = await findPortrait(name);
      if (!portrait?.url) return useFallback(image);
      image.addEventListener("load", () => revealImage(image, portrait), { once: true });
      image.addEventListener("error", () => useFallback(image), { once: true });
      image.src = portrait.url;
      if (image.complete && image.naturalWidth > 0) revealImage(image, portrait);
    } catch {
      if (image.getAttribute("src") && image.complete && image.naturalWidth > 0) revealImage(image);
      else useFallback(image);
    }
  }

  function initialize() {
    const images = [...document.querySelectorAll(imageSelector)];
    const observer = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        loadPortrait(entry.target);
      });
    }, { rootMargin: "320px" }) : null;

    images.forEach((image) => {
      image.addEventListener("load", () => revealImage(image));
      image.addEventListener("error", () => {
        image.dataset.portraitAttempted = "false";
        loadPortrait(image);
      });
      if (observer) observer.observe(image);
      else loadPortrait(image);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
