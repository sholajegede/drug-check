'use client';

import { useState } from 'react';
import { type Language, isLanguage } from '@/lib/languages';
import type { GreenbookRecord, PackReading, ScanResult, Verdict } from '@/lib/types';
import { Ask } from './ask';
import { Listen } from './listen';

const LANGUAGE_KEY = 'drug-check:language';

const HEADLINES: Record<Verdict['kind'], { tone: 'ok' | 'warn' | 'retry'; title: string; note?: string }> = {
  match: { tone: 'ok', title: 'Registered with NAFDAC and matches this pack' },
  mismatch: {
    tone: 'warn',
    title: 'This number belongs to a different medicine',
    note: 'Show it to a pharmacist before you use it.',
  },
  not_listed: {
    tone: 'warn',
    title: 'Not found in the NAFDAC Greenbook',
    note: 'The Greenbook lists registered drugs only, so this does not prove it is fake. Check the number on NAFDAC’s full register below.',
  },
  unclear_number: {
    tone: 'retry',
    title: 'The NAFDAC number is not clear',
    note: 'Take a closer photo of the number in good light, without glare.',
  },
  no_number: { tone: 'retry', title: 'No NAFDAC number found', note: 'Take a photo of the side that shows it.' },
  unreadable: { tone: 'retry', title: 'Could not read this pack', note: 'Try again in good light, closer to the label.' },
  lookup_failed: { tone: 'retry', title: 'Could not reach NAFDAC', note: 'The Greenbook did not answer. Try again in a minute.' },
};

/** Result only renders after a scan in the browser, so reading storage here is safe. */
function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return isLanguage(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

interface Props {
  photo: string;
  result: ScanResult;
  onRetry: () => void;
  onRescan: () => void;
}

export function Result({ photo, result, onRetry, onRescan }: Props) {
  const { reading, verdict } = result;
  const headline = HEADLINES[verdict.kind];
  const [language, setLanguage] = useState<Language>(savedLanguage);

  function choose(next: Language) {
    setLanguage(next);
    try {
      localStorage.setItem(LANGUAGE_KEY, next);
    } catch {}
  }

  const checked = headline.tone !== 'retry';

  return (
    <section className="result">
      <div className={`verdict verdict-${headline.tone}`}>
        <span className="verdict-mark" aria-hidden="true">
          {headline.tone === 'ok' ? '✓' : headline.tone === 'warn' ? '!' : '↻'}
        </span>
        <div>
          <h2>{headline.title}</h2>
          {headline.note && <p>{headline.note}</p>}
          <div className="flags">
            {verdict.packExpired && <span className="flag">Pack expired</span>}
            {verdict.registrationActive === false && verdict.record?.status && (
              <span className="flag">Registration: {verdict.record.status}</span>
            )}
            {reading.scratchPanel && <span className="flag flag-info">Has a scratch code</span>}
          </div>
        </div>
      </div>

      {verdict.kind === 'lookup_failed' && (
        <button type="button" className="primary" onClick={onRetry}>
          Check NAFDAC again
        </button>
      )}
      {verdict.kind === 'not_listed' && reading.nrn && <CheckRegister nrn={reading.nrn} />}
      {(verdict.kind === 'not_listed' || verdict.kind === 'mismatch') && <Report />}

      <div className="pack">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="thumb" src={photo} alt="The pack you scanned" />
        <Compare reading={reading} record={verdict.record} differences={verdict.differences} />
      </div>

      {checked && (
        <>
          <Listen token={result.token} language={language} onLanguage={choose} />
          <Ask token={result.token} language={language} />
        </>
      )}

      <button type="button" className="secondary" onClick={onRescan}>
        Scan another pack
      </button>
    </section>
  );
}

const REGISTER_URL = 'https://registration.nafdac.gov.ng/';
const COMPLAINT_LINES = ['0909 763 0506', '0909 763 0507'];

function CheckRegister({ nrn }: { nrn: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="next-step" aria-label="Check on the NAFDAC register">
      <h3>Check NAFDAC’s full register</h3>
      <ol>
        <li>Open the register and choose “Verify Products”.</li>
        <li>
          Enter this number exactly, with the dash:{' '}
          <button
            type="button"
            className="nrn"
            onClick={() => {
              void navigator.clipboard?.writeText(nrn).then(() => setCopied(true));
            }}
          >
            {nrn} {copied ? '· copied' : '· copy'}
          </button>
        </li>
        <li>Check that the name, company and ingredients it shows match this pack.</li>
      </ol>
      <a className="primary" href={REGISTER_URL} target="_blank" rel="noreferrer">
        Open NAFDAC’s register
      </a>
    </section>
  );
}

function Report() {
  return (
    <p className="report">
      Not on the register, or something looks wrong? Show it to your pharmacist and report it to
      NAFDAC:{' '}
      {COMPLAINT_LINES.map((line, i) => (
        <span key={line}>
          {i > 0 && ' or '}
          <a href={`tel:${line.replace(/\s/g, '')}`}>{line}</a>
        </span>
      ))}
      .
    </p>
  );
}

function Compare({
  reading,
  record,
  differences,
}: {
  reading: PackReading;
  record: GreenbookRecord | null;
  differences: Verdict['differences'];
}) {
  const packIngredients = reading.ingredients.map((i) => i.name).join(', ') || null;
  const packStrengths = reading.ingredients.map((i) => i.strength).filter(Boolean).join(', ') || null;
  const rows: Array<[string, string | null, string | null, boolean]> = [
    ['Name', reading.productName, record?.productName ?? null, false],
    ['Contains', packIngredients, record ? [record.ingredient, record.synonym && `(${record.synonym})`].filter(Boolean).join(' ') : null, differences.includes('ingredient')],
    ['Strength', packStrengths, record?.strength ?? null, differences.includes('strength')],
    ['Company', reading.manufacturer, record?.applicant ?? null, false],
    ['NAFDAC no.', reading.nrn, record?.nrn ?? null, false],
  ];
  if (record?.status) rows.push(['Status', null, record.status, false]);
  if (reading.expiry) rows.push(['Expires', reading.expiry, null, false]);

  return (
    <table className="compare">
      <thead>
        <tr>
          <th scope="col" />
          <th scope="col">On the pack</th>
          <th scope="col">NAFDAC record</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, onPack, onRecord, differs]) => (
          <tr key={label} className={differs ? 'differs' : undefined}>
            <th scope="row">{label}</th>
            <td>{onPack ?? '—'}</td>
            <td>{record ? (onRecord ?? '—') : label === 'Name' ? 'No record' : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
