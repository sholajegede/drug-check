import { FAQ, SITE } from '@/lib/site';
import { JsonLd } from './json-ld';

const STEPS = [
  {
    title: 'Snap the pack',
    text: 'Point your phone at the side of the pack with the NAFDAC number. Drug Check reads the number, the name, the ingredient and the strength.',
  },
  {
    title: 'It checks NAFDAC',
    text: 'The number is looked up in the NAFDAC Greenbook, and the medicine registered under it is compared with the one in your hand.',
  },
  {
    title: 'Hear the answer',
    text: 'The result and the pack’s directions are read to you in English, Pidgin, Yorùbá, Hausa or Igbo. Tap to ask a question out loud.',
  },
];

const RESULTS = [
  ['Registered and matches this pack', 'The number is in the Greenbook, and the ingredient and strength agree with the pack.'],
  ['This number belongs to a different medicine', 'The number is real, but NAFDAC registered it for another ingredient or strength.'],
  ['Not found in the NAFDAC Greenbook', 'The number isn’t listed. Drug Check opens NAFDAC’s full register so you can check it yourself.'],
  ['The NAFDAC number is not clear', 'Part of the number is blurred or hidden, so it asks for a closer photo.'],
];

const app = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  applicationCategory: 'HealthApplication',
  operatingSystem: 'Any (runs in the phone browser)',
  browserRequirements: 'Requires a browser with camera access',
  inLanguage: ['en', 'pcm', 'yo', 'ha', 'ig'],
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
  featureList: [
    'Reads the NAFDAC registration number from a photo of the pack',
    'Checks the number against the NAFDAC Greenbook',
    'Compares the ingredient and strength on the pack with the registered record',
    'Reads the result aloud in English, Nigerian Pidgin, Yorùbá, Hausa and Igbo',
    'Answers spoken questions from the pack and the NAFDAC product summary',
  ],
  areaServed: { '@type': 'Country', name: 'Nigeria' },
  author: { '@type': 'Person', ...SITE.author },
  codeRepository: SITE.repo,
};

const faq = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
};

/** What Drug Check does, in words people and crawlers can read without the camera. */
export function About() {
  return (
    <section className="about" aria-labelledby="about-title">
      <JsonLd data={app} />
      <JsonLd data={faq} />
      <h2 id="about-title">How Drug Check works</h2>
      <ol className="steps">
        {STEPS.map((s) => (
          <li key={s.title}>
            <b>{s.title}</b>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>

      <h2>What the answer means</h2>
      <dl className="results">
        {RESULTS.map(([t, d]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>

      <h2>Questions</h2>
      <div className="faq">
        {FAQ.map(({ q, a }) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>

      <p className="small">
        Built by <a href={SITE.author.url}>Shola Jegede</a> on <a href="https://plotweaver.app">Plotweaver</a>. The
        code is on <a href={SITE.repo}>GitHub</a>.
      </p>
    </section>
  );
}
