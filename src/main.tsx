import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { compare, normalizePersian, type Match, type PageText } from './compare';
import './style.css';

const outcome = {
  exact: ['Exact match', 'The expected value appears in the extracted text.'],
  normalized: ['Match after normalization', 'The PDF contains a variant, not the exact expected text.'],
  missing: ['Not found', 'No single extracted line contains the expected value. Check the preview for split or reordered text.'],
  'no-text': ['No extractable text', 'This may be an image-only PDF. This tool does not run OCR.'],
};

function App() {
  const [file, setFile] = useState<File>();
  const [expected, setExpected] = useState('');
  const [mode, setMode] = useState<'phrase' | 'id'>('phrase');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ match: Match; pages: PageText[] }>();

  function reset() { setError(''); setResult(undefined); }

  return <main>
    <header>
      <p className="tag">PDF PREFLIGHT / 01 <span>LOCAL ONLY</span></p>
      <h1>Persian PDF<br />Copy Check<span>.</span></h1>
      <p>What looks right on screen doesn’t always copy right. Check a Persian phrase or tracking ID against the PDF’s text layer.</p>
    </header>
    <form onSubmit={async e => {
      e.preventDefault();
      reset();
      if (!file || !normalizePersian(expected)) { setError('Choose a PDF and enter an expected value.'); return; }
      if (mode === 'id' && /\s/.test(normalizePersian(expected))) { setError('Enter one tracking ID without spaces.'); return; }
      setBusy(true);
      try {
        const { readPdf } = await import('./pdf');
        const pages = await readPdf(file);
        setResult({ match: compare(pages, expected, mode === 'id'), pages });
      } catch (reason) {
        const safe = reason instanceof Error && /^(Choose|This file|This demo|The extracted|Text extraction)/.test(reason.message);
        setError(safe ? reason.message : 'Could not extract text. Check that the PDF is valid and unlocked.');
      } finally { setBusy(false); }
    }}>
      <fieldset disabled={busy}>
        <legend>Check a document</legend>
        <label htmlFor="file">01 / PDF file</label>
        <input id="file" type="file" accept=".pdf,application/pdf" onChange={e => { setFile(e.target.files?.[0]); reset(); }} />
        <small>Up to 10 MB and 30 pages. The PDF stays in this browser.</small>
        <label htmlFor="mode">02 / Match mode</label>
        <select id="mode" value={mode} onChange={e => { setMode(e.target.value as 'phrase' | 'id'); reset(); }}><option value="phrase">Persian phrase</option><option value="id">Whole tracking ID</option></select>
        <label htmlFor="expected">03 / Expected value</label>
        <input id="expected" value={expected} maxLength={300} dir="auto" placeholder={mode === 'phrase' ? 'پیگیری درخواست' : '۰۰۲۱۸'} onChange={e => { setExpected(e.target.value); reset(); }} />
        <button type="submit">{busy ? 'Extracting…' : 'Check text layer'}</button>
      </fieldset>
    </form>
    <section aria-label="Check result" aria-live="polite">
      {busy && <p>Extracting text locally…</p>}
      {error && <p className="error">{error}</p>}
      {result && <div className="result" data-outcome={result.match.status}>
        <h2>{outcome[result.match.status][0]}</h2>
        <p>{outcome[result.match.status][1]}</p>
        {result.match.pages.length > 0 && <p>Pages: {result.match.pages.join(', ')}</p>}
        {result.match.status !== 'no-text' && <details>
          <summary>Extracted preview (first 5,000 characters)</summary>
          <pre dir="auto">{result.pages.map(p => `[Page ${p.page}]\n${p.lines.join('\n')}`).join('\n\n').slice(0, 5_000)}</pre>
        </details>}
      </div>}
    </section>
    <footer><p><strong>What gets normalized:</strong> Arabic presentation forms, Arabic and Persian ی and ک, Persian/Arabic-Indic digits, whitespace and ZWNJ, and bidi controls. Leading zeros still matter.</p><p><strong>Scope:</strong> PDF.js extraction, not a visual comparison or a guarantee about clipboard behavior in other viewers. Matching stays on one extracted line and does not use OCR.</p></footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
