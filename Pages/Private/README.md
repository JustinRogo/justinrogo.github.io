# Private (password-protected pages)

Pages that only people with the shared password can read. Every file here is generated: don't edit it by hand.

- Address: <https://justinrogo.github.io/Pages/Private/>
- Not listed in `data/pages.json` or the sitemap, and marked `noindex`.

## How it works

The readable pages live in the Git-ignored `private/` folder at the repository root. [`scripts/encrypt-private.mjs`](../../scripts/encrypt-private.mjs) (`npm run private`) encrypts each one into a file here with the same name:

- Each `.html` file here is a small unlock page carrying its page encrypted with AES-GCM. The key comes from the password through PBKDF2-SHA256 (600,000 iterations), and the page is decrypted in the visitor's browser.
- [`vault.json`](vault.json) holds the salt and settings shared by every page. Because re-running with the same password keeps the salt, visitors who ticked "Remember me on this device" stay unlocked.
- `index.html` lists the other private pages, built from the `<!-- private-pages -->` marker in `private/index.html`.

The script deletes HTML files here that no longer have a source in `private/`. It leaves other files alone, including this README.

The layout here mirrors `private/`, subfolders included. To move a private page into a folder of its own, move it within `private/` and re-run the script. Old addresses aren't forwarded, so update any links that point to it.

## Update

```sh
npm run private                        # encrypt with the current password
npm run private -- --change-password   # new password; signs everyone out
```

The password comes from `PRIVATE_PASSWORD` in the environment or `.env.local`, or a prompt. Commit this folder; never commit `private/`. More detail is in the root [`README.md`](../../README.md#password-protected-section).
