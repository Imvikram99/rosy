import { IntentLabel } from "../domain/types";

export interface KeywordRule {
  term: string;
  regex: RegExp;
  weight: number;
}

export type DeterministicDictionary = Record<
  Exclude<IntentLabel, "uncertain" | "low_intent">,
  KeywordRule[]
>;

const PRICE_RULES: KeywordRule[] = [
  { term: "price", regex: /\bprice\b/i, weight: 1.0 },
  { term: "pricing", regex: /\bpricing\b/i, weight: 1.0 },
  { term: "how much", regex: /\bhow\s+much\b/i, weight: 1.2 },
  { term: "cost", regex: /\bcost\b/i, weight: 0.9 },
  { term: "fee", regex: /\bfee(s)?\b/i, weight: 0.7 },
  { term: "quote", regex: /\bquote\b/i, weight: 0.9 },
  { term: "rate", regex: /\brate(s)?\b/i, weight: 0.8 },
  { term: "budget", regex: /\bbudget\b/i, weight: 0.7 },
  { term: "package price", regex: /\bpackage\s+price\b/i, weight: 1.1 },
];

const BOOKING_RULES: KeywordRule[] = [
  { term: "book", regex: /\bbook(ing|ed)?\b/i, weight: 1.0 },
  {
    term: "appointment",
    regex: /\bappointment(s)?\b/i,
    weight: 1.0,
  },
  { term: "schedule", regex: /\bschedule(d)?\b/i, weight: 0.9 },
  { term: "demo", regex: /\bdemo\b/i, weight: 1.0 },
  {
    term: "consultation",
    regex: /\bconsult(ation)?\b/i,
    weight: 1.1,
  },
  { term: "availability", regex: /\bavailability\b/i, weight: 0.7 },
  { term: "time slot", regex: /\btime\s+slot(s)?\b/i, weight: 0.9 },
  { term: "call", regex: /\bcall\b/i, weight: 0.6 },
  {
    term: "get started",
    regex: /\b(get\s+started|start\s+now)\b/i,
    weight: 0.7,
  },
];

const DETAILS_RULES: KeywordRule[] = [
  { term: "details", regex: /\bdetails?\b/i, weight: 1.0 },
  {
    term: "more info",
    regex: /\b(more\s+info|information)\b/i,
    weight: 0.9,
  },
  {
    term: "does this work",
    regex: /\bdoes\s+this\s+work\b/i,
    weight: 0.9,
  },
  {
    term: "can you explain",
    regex: /\b(can\s+you\s+explain|explain\s+this)\b/i,
    weight: 1.0,
  },
  {
    term: "where is the link",
    regex: /\b(where\s+is\s+(the\s+)?)?link\b/i,
    weight: 0.9,
  },
  { term: "send link", regex: /\bsend\s+(me\s+)?(the\s+)?link\b/i, weight: 1.0 },
  { term: "how it works", regex: /\bhow\s+it\s+works?\b/i, weight: 0.8 },
  { term: "what includes", regex: /\bwhat\s+(is\s+)?included\b/i, weight: 0.8 },
  { term: "specs", regex: /\bspec(s|ifications)?\b/i, weight: 0.7 },
];

const SPAM_RULES: KeywordRule[] = [
  {
    term: "promo spam",
    regex: /\b(free\s+followers|buy\s+followers|boost\s+followers)\b/i,
    weight: 1.2,
  },
  { term: "crypto spam", regex: /\b(crypto|bitcoin)\s+(signal|pump)\b/i, weight: 1.2 },
  { term: "telegram handle", regex: /\btelegram\b/i, weight: 0.8 },
  { term: "whatsapp push", regex: /\bwhats?app\s+me\b/i, weight: 0.8 },
  {
    term: "suspicious url",
    regex: /https?:\/\/(tinyurl|bit\.ly|t\.co)\//i,
    weight: 0.7,
  },
  { term: "adult spam", regex: /\b(sex|xxx|nudes?)\b/i, weight: 1.5 },
];

export const DICTIONARY_NAME = "intent_keyword_v1";

export const KEYWORD_DICTIONARY: DeterministicDictionary = {
  price_inquiry: PRICE_RULES,
  booking_inquiry: BOOKING_RULES,
  product_detail_inquiry: DETAILS_RULES,
  spam_low_quality: SPAM_RULES,
};

export const RISK_MARKERS: KeywordRule[] = [
  { term: "refund", regex: /\brefund\b/i, weight: 1.2 },
  { term: "scam", regex: /\bscam\b/i, weight: 1.4 },
  { term: "complaint", regex: /\bcomplain(t|ing)?\b/i, weight: 1.1 },
  { term: "legal", regex: /\blegal\b/i, weight: 1.0 },
  { term: "chargeback", regex: /\bcharge\s*back\b/i, weight: 1.3 },
  { term: "cancel", regex: /\bcancel(lation|ed)?\b/i, weight: 0.8 },
];

export const LOW_INTENT_PATTERNS: RegExp[] = [
  /^\s*(thanks?|ok|cool|nice|great|lol|wow|yep|nope)\s*[!.]*\s*$/i,
  /^\s*(first|follow\s*back|hi)\s*[!.]*\s*$/i,
  /^\s*[^a-zA-Z0-9\s]{1,6}\s*$/u,
];
