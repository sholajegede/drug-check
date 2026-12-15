'use client';

import { useEffect, useState } from 'react';

const STEPS = ['Reading the pack', 'Checking the NAFDAC Greenbook', 'Comparing the two'];

export function Checking({ photo }: { photo: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2600);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="checking" aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="snap" src={photo} alt="The photo being checked" />
      <ol className="steps">
        {STEPS.map((label, i) => (
          <li key={label} data-state={i < step ? 'done' : i === step ? 'now' : 'later'}>
            {label}
          </li>
        ))}
      </ol>
    </section>
  );
}
