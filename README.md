# Persian PDF Copy Check

A browser-local preflight for Persian exports. Pick a PDF and enter a phrase or a whole tracking ID you expect to be copyable. The result distinguishes exact extracted text, a match only after normalization, missing text, and a document with no extractable text. The preview shows what PDF.js saw, not a reconstruction of how the PDF looked.

## Run locally

Requires Node.js 24+.

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Vite production output is in `dist/`. Serve it over HTTP, including from localhost, to load the bundled worker. It needs no external requests after installation/build. There is no backend, upload, telemetry, OCR, PDF editing, or PDF rendering.

## Matching policy

- Phrase matching searches a case-sensitive substring on one extracted line, not across lines or pages; whole tracking ID mode requires token boundaries.
- The normalization path folds Arabic presentation forms and Arabic kaf/yeh and both Arabic numeral sets, uses NFC and collapses whitespace and ZWNJ to spaces, and drops bidi formatting controls. Leading zeros are preserved.
- Exact means equivalent to the string extracted by PDF.js with its optional normalization disabled. It doesn't mean the raw PDF bytes contain that string or that every reader's clipboard will produce the same result.
- Complex columns, positioned glyphs, fonts without usable Unicode maps, and bidi reordering may produce extraction mismatches. Image-only files can have convincing visuals but no text layer.
- Limits: 10 MB per PDF, 30 pages, 100,000 extracted characters, 12-second extraction deadline, 300-character expected value, and 5,000-character preview. These are demo limits, not a claim that arbitrary untrusted PDFs are risk-free.

## Fixtures

All test documents are synthetic and committed in `tests/fixtures`: a real Persian text layer, a text layer with Arabic orthographic variants and leading-zero numbers, an image-only page, and a Chromium PDF export whose positioned glyphs do not yield the expected logical phrase in PDF.js. The first fixture uses an explicit logical Unicode map so a known Persian word matches exactly.

The checked-in PDFs do not need to be regenerated to run the tests. See the two generator scripts under `tests/` for their synthetic source and prerequisites. Noto Naskh Arabic is embedded in the text fixtures under the [SIL Open Font License](tests/fixtures/Noto-OFL.txt).
