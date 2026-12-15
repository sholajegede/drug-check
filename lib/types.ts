export interface Ingredient {
  name: string;
  strength: string | null;
}

/** What Claude read off the photo, as printed. */
export interface PackReading {
  legible: boolean;
  nrn: string | null;
  /** False when any character of the number is blurred, cut off or hidden by glare. */
  nrnClear: boolean;
  productName: string | null;
  ingredients: Ingredient[];
  manufacturer: string | null;
  expiry: string | null;
  uses: string | null;
  directions: string | null;
  warnings: string | null;
  otherText: string | null;
  scratchPanel: boolean;
  scratchShortCode: string | null;
}

/** One row of the NAFDAC Greenbook. */
export interface GreenbookRecord {
  nrn: string;
  productName: string;
  ingredient: string;
  synonym: string | null;
  strength: string | null;
  form: string | null;
  route: string | null;
  applicant: string | null;
  category: string | null;
  status: string | null;
  approvalDate: string | null;
  expiryDate: string | null;
  smpcUrl: string | null;
}

export type VerdictKind =
  | 'match'
  | 'mismatch'
  | 'not_listed'
  | 'unclear_number'
  | 'no_number'
  | 'unreadable'
  | 'lookup_failed';

export interface Verdict {
  kind: VerdictKind;
  record: GreenbookRecord | null;
  /** Fields that disagree between the pack and the record. */
  differences: Array<'ingredient' | 'strength'>;
  packExpired: boolean;
  registrationActive: boolean | null;
}

export interface ScanResult {
  reading: PackReading;
  verdict: Verdict;
  script: string;
  token: string;
}

export interface SpokenText {
  language: string;
  text: string;
  audio: string;
}

export type AnswerSource = 'pack' | 'nafdac' | 'both' | null;

export interface AskResult {
  question: string;
  questionEnglish: string;
  questionLanguage: string;
  answerable: boolean;
  source: AnswerSource;
  answerEnglish: string;
  answer: SpokenText;
}
