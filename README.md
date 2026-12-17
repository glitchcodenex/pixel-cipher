# PIXEL//CIPHER — Image Hashing Laboratory

**Image in. Fingerprint out.**

PIXEL//CIPHER is a browser-based laboratory for generating SHA-256 fingerprints from image files and text, and comparing them with reference hashes. It is a static, privacy-first utility: no backend, no database, no external API, no account, and no analytics.

> **Hashing, not encryption.** SHA-256 is a one-way hash function. The original image cannot be recovered from its fingerprint.

## What it does

- Loads one image at a time by click, keyboard, or drag-and-drop.
- Accepts PNG, JPG, JPEG, WEBP, GIF, and BMP files up to 25 MB.
- Shows a local preview, filename, format, file size, image dimensions, and processing status.
- Computes SHA-256 with the native Web Crypto API (`crypto.subtle.digest`) from the **original file bytes**.
- Displays the 256-bit digest as a 64-character lowercase hexadecimal string.
- Reports the algorithm, digest length, output length, actual processing duration, and generation timestamp.
- Copies the fingerprint to the clipboard or downloads it as a `.txt` file.
- Switches between image and text input. Text is hashed as its exact UTF-8 bytes.
- Compares the loaded image fingerprint with a pasted reference hash.
- Validates that the reference contains exactly 64 hexadecimal characters. Comparison is case-insensitive and ignores spaces and line breaks.
- Can be installed as a Progressive Web App (optional service worker).

## Privacy and security

- All reading, previewing, and hashing happens in your browser.
- Bytes are never sent to a server or a third-party service.
- Images are held in memory only through temporary `blob:` URLs.
- Clearing an image or closing the page discards the preview and the fingerprint.

## Run locally

Web Crypto requires a secure context. Use `localhost` or HTTPS.

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

## Deploy to GitHub Pages

1. Put these files at the root of a GitHub repository.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select your branch and the `/ (root)` folder, then save.
5. Open the HTTPS Pages URL.

All paths are relative, so the app works from a user site or a project subpath.

## License

MIT for the code. Fonts and icons have their own licenses in `assets/licenses/`.
