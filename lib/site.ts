/** One place for the facts every page, preview and crawler file repeats. */
export const SITE = {
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://drug-check.sholajegede.com',
  name: 'Drug Check',
  title: 'Drug Check: is your drug original? Check a NAFDAC number in your language',
  description:
    'Take a photo of a drug pack. Drug Check tells you if the NAFDAC number belongs to that drug and reads the pack to you in English, Pidgin, Yorùbá, Hausa or Igbo.',
  repo: 'https://github.com/sholajegede/drug-check',
  author: {
    name: 'Shola Jegede',
    url: 'https://sholajegede.com',
    sameAs: ['https://github.com/sholajegede', 'https://x.com/wani_shola', 'https://www.linkedin.com/in/sholajegede'],
  },
} as const;

export const FAQ = [
  {
    q: 'How do I check if my drug is original in Nigeria?',
    a: 'Open Drug Check on your phone and take a photo of the pack with the NAFDAC number in the frame. It reads the number, looks it up in the NAFDAC Greenbook and checks that the medicine registered under that number is the one in your hand.',
  },
  {
    q: 'Is a real NAFDAC number enough to prove a drug is genuine?',
    a: 'No. A fake pack can print a real number. Drug Check compares the name, active ingredient and strength on the pack with what NAFDAC registered under that number, and tells you when they disagree.',
  },
  {
    q: 'What if the number is not in the Greenbook?',
    a: 'The Greenbook only lists registered drugs, so Drug Check never calls the drug fake. It shows the number, opens NAFDAC’s full register so you can check it yourself, and gives NAFDAC’s complaint lines.',
  },
  {
    q: 'Which languages does it speak?',
    a: 'English, Nigerian Pidgin, Yorùbá, Hausa and Igbo. It reads the result and the pack’s directions aloud, and you can ask a question out loud in any of them, even mixing English and a Nigerian language in one sentence.',
  },
  {
    q: 'Does Drug Check save my photo?',
    a: 'No. The photo stays in your browser while the result is on screen. The server passes it to Claude to read the label and does not store it.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. It runs in your phone’s browser with no app to install and no account. It is a demo, not medical advice, so ask your pharmacist when in doubt.',
  },
] as const;
