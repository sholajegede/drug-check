# Drug Check

Is your drug original? Take a photo of a drug pack and Drug Check answers. It reads the NAFDAC registration number off the pack, looks it up in the NAFDAC Greenbook, and checks that the medicine registered under that number is the one in your hand. Then it reads the result and the pack's own directions aloud in English, Pidgin, Yorùbá, Hausa or Igbo. If you have a question, tap the button and ask it in any of those languages.

Try it on a phone: **[drug-check.sholajegede.com](https://drug-check.sholajegede.com/)**

![How Drug Check works](docs/architecture.png)

![Drug Check on a phone: the camera, the result and the result read in Yorùbá](docs/screens.png)

A real scan of a rehydration sachet. Its number, A7-101038, is not in the Greenbook, so the app shows how to check NAFDAC's full register and reads the result in Yorùbá.

## Why it exists

A registration number on its own proves very little, because a fake pack can print a real one. What matters is whether the number belongs to this medicine. So Drug Check compares two things: what is printed on the pack (name, active ingredient, strength) and what NAFDAC registered under that number. When they disagree, it says so in plain words.

The other half is language. A leaflet in English doesn't help someone who reads Yorùbá better, or who doesn't read at all. Plotweaver translates the result into the language the person picks and speaks it. It also understands questions asked out loud, including ones that mix English and a Nigerian language in one sentence.

## What it says, and what it won't

Every result is one of these:

| Result | When |
| --- | --- |
| **Registered and matches this pack** | The number is in the Greenbook, and the ingredient and strength agree with the pack. |
| **This number belongs to a different medicine** | The number is in the Greenbook, but under a different ingredient or strength. |
| **Not found in the NAFDAC Greenbook** | The number isn't listed. The Greenbook only lists registered drugs, so the app never calls this fake. It shows the number, opens NAFDAC's full register ([NAPAMS](https://registration.nafdac.gov.ng/)) so you can check it yourself, and gives NAFDAC's complaint lines in case it isn't there either. NAPAMS asks for a captcha on every search, so the app sends you there instead of checking for you. |
| **No number found / could not read / could not reach NAFDAC** | The app asks you to try again. |

It also flags a pack past its expiry date and a registration that isn't active. If the pack has a scratch-off authentication panel, it tells you to text the code to the short code printed beside it.

What gets read aloud is written from a template, not by a model. It only repeats what the pack prints and what the Greenbook record holds. Answers to spoken questions come from Claude, which only sees the pack text, the record and NAFDAC's SmPC for the product when the record links one. Every answer shows whether it came from the pack or from the NAFDAC document. When neither of them answers the question, the app says so and tells you to ask your pharmacist. Translations are marked as machine translations.

## How it works

1. The browser takes a photo and sends it to `/api/scan`. Your API keys stay on the server. It asks for the back camera's highest resolution and sends only the part inside the frame at full detail, because NAFDAC numbers are printed small. Where the phone allows it (Android Chrome), you can tap to focus, zoom and turn on the light. Safari on iPhone focuses by itself.
2. Claude reads the printed text: the NAFDAC number, name, ingredients, strengths, expiry, directions and warnings.
3. The server looks the number up in the [NAFDAC Greenbook](https://greenbook.nafdac.gov.ng/). The Greenbook has no API. Its search page loads results from a DataTables endpoint, and its number search matches any number that contains the text, so the server keeps only the exact match.
4. The server compares the pack with the record and writes the script that will be read aloud. It signs the result and sends it back to the browser, so no database is needed.
5. When you pick a language, `/api/speak` translates the script with Plotweaver (`POST /v1/translations`) and voices it (`POST /v1/speech`).
6. When the scan matches a record that links an SmPC (the official summary of product characteristics, with uses, doses and side effects), the server downloads it from NAFDAC and keeps it in memory. Most of the leaflet's instructions are in it, so nobody has to photograph the leaflet.
7. When you tap to ask, the browser records WAV until you stop talking and sends it to `/api/ask`. Plotweaver transcribes the question with the medical word list and the drug names from this pack, and detects which language you spoke. The question is translated to English for Claude, and Claude answers from the pack, the record and the SmPC. The answer is translated back and spoken in the same language.

Packs print in capitals, and speech engines read a word in capitals letter by letter. Before anything is spoken, capital words become ordinary words, except real short forms such as NAFDAC and BP.

Speech and transcription go through [`plotweaver-ai-provider`](https://www.npmjs.com/package/plotweaver-ai-provider) with the Vercel AI SDK. Claude runs through `@ai-sdk/anthropic`.

## Your photo and your voice

The app saves nothing. The photo lives in the browser's memory while the result is on screen, and the server passes it straight to Claude to read the label without writing it anywhere. Anthropic's API deletes inputs within 30 days ([data retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)). A spoken question goes to Plotweaver to be transcribed, and its text goes to Claude to be answered.

## Run it

You need Node 22 or later, a Plotweaver API key and an Anthropic API key.

```bash
npm install
cp .env.example .env.local
```

Put your keys in `.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000. On a laptop, use **Choose photo** if you have no camera pointed at a pack.

Phones only allow the camera on HTTPS. To try it on a phone, put the dev server behind a tunnel, for example `cloudflared tunnel --url http://localhost:3000`, and open the HTTPS address it prints.

| Variable | What it is for |
| --- | --- |
| `PLOTWEAVER_API_KEY` | Translation, speech and transcription |
| `ANTHROPIC_API_KEY` | Reading the pack and answering questions |
| `SCAN_SECRET` | Signs scan results. Without it, a random secret is made at start and results stop working when the server restarts. Set it in production. |

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

The tests cover reading NAFDAC numbers, the Greenbook lookup, the pack-versus-record comparison, the script, the SmPC download, the answer sources, signing and the WAV encoder.

## Limits

- The Greenbook lists registered drugs, not every product NAFDAC approves. A missing number means "check NAFDAC's full register", nothing more.
- A pack that copies the right name, ingredient, strength and number will pass. That is what the scratch-code check on the pack is for.
- Translations of medical text can be wrong. The app says so on every translation.

This is a demo, not medical advice.
