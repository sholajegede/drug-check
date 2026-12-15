import { createAnthropic } from '@ai-sdk/anthropic';
import type { LanguageModel } from 'ai';
import { required } from './env';
import { createVoice, type Voice } from './voice';

const MODEL = 'claude-sonnet-5-5';

export function claude(): LanguageModel {
  return createAnthropic({ apiKey: required('ANTHROPIC_API_KEY') })(MODEL);
}

export function voice(): Voice {
  return createVoice(required('PLOTWEAVER_API_KEY'));
}
