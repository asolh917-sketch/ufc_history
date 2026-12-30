# Fighter portraits, credits and licensing

The archive must not treat every image found online as free to reuse.

## Portrait layers

1. A small number of starter profiles use an existing UFC athlete-page image URL.
2. The browser can query the Wikipedia page-image API as a display fallback when there is no local image. This fallback is not bundled in the project, and a Wikipedia thumbnail is **not automatically a freely reusable image**. A visible source link helps identify where it came from, but does not grant a licence.
3. `npm run portraits:download` searches Wikimedia Commons for exact-name portrait candidates. It accepts only licences matching the downloader's reusable set (CC0, public domain, CC BY or CC BY-SA), downloads the image to `public/images/fighters/`, updates the champion JSON, and writes attribution data to `public/images/fighters/manifest.json`.

## Required credit fields

For every downloaded image, the manifest stores:

- fighter name;
- local image path;
- artist/creator;
- licence name and licence URL;
- source page URL;
- original file URL.

Check the manifest before publishing. Use:

```bash
npm run portraits:credits
```

If no unambiguous, reusable image is found, the script deliberately skips it and the website shows its designed initials fallback. Do not replace this fallback with an uncredited image copied from Google, social media, or an unrelated athlete.

## Limitations

The downloader cannot guarantee a suitable free portrait for every champion. The Wikipedia fallback may display an image whose licence has not been independently reviewed; for a public commercial deployment, replace it with a properly licensed portrait or keep the initials fallback. This project does not grant image rights.
