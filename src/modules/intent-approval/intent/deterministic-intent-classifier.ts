import { IntentLabel, IntentRuleHit } from "../domain/types";
import {
  DICTIONARY_NAME,
  KEYWORD_DICTIONARY,
  LOW_INTENT_PATTERNS,
  RISK_MARKERS,
} from "./keyword-dictionaries";

export interface DeterministicIntentResult {
  label: IntentLabel;
  confidence: number;
  explanation: string[];
  ruleHits: IntentRuleHit[];
  riskScore: number;
  riskTerms: string[];
}

interface LabelScore {
  label: Exclude<IntentLabel, "uncertain" | "low_intent">;
  totalWeight: number;
  hits: IntentRuleHit[];
}

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function scoreToConfidence(totalWeight: number): number {
  const score = 0.22 + totalWeight / 3.1;
  return Number(Math.max(0, Math.min(0.98, score)).toFixed(2));
}

function scanRisk(text: string): { riskScore: number; riskTerms: string[] } {
  const matched = RISK_MARKERS.filter((rule) => rule.regex.test(text));
  const totalWeight = matched.reduce((acc, rule) => acc + rule.weight, 0);
  return {
    riskScore: Number(Math.min(1, totalWeight / 2.4).toFixed(2)),
    riskTerms: matched.map((rule) => rule.term),
  };
}

export class DeterministicIntentClassifier {
  classify(inputText: string): DeterministicIntentResult {
    const text = normalize(inputText);

    if (!text) {
      return {
        label: "uncertain",
        confidence: 0,
        explanation: ["Empty message content."],
        ruleHits: [],
        riskScore: 0,
        riskTerms: [],
      };
    }

    if (LOW_INTENT_PATTERNS.some((pattern) => pattern.test(text))) {
      const risk = scanRisk(text);
      return {
        label: "low_intent",
        confidence: 0.82,
        explanation: [
          "Message matches low-intent pattern and has no buying signal.",
        ],
        ruleHits: [],
        riskScore: risk.riskScore,
        riskTerms: risk.riskTerms,
      };
    }

    const scores: LabelScore[] = Object.entries(KEYWORD_DICTIONARY).map(
      ([label, rules]) => {
        const hits = rules
          .filter((rule) => rule.regex.test(text))
          .map<IntentRuleHit>((rule) => ({
            label: label as LabelScore["label"],
            dictionary: DICTIONARY_NAME,
            matchedTerm: rule.term,
            weight: rule.weight,
          }));

        return {
          label: label as LabelScore["label"],
          hits,
          totalWeight: hits.reduce((acc, hit) => acc + hit.weight, 0),
        };
      },
    );

    const sorted = [...scores].sort((a, b) => b.totalWeight - a.totalWeight);
    const best = sorted[0];
    const second = sorted[1];
    const bestConfidence = scoreToConfidence(best.totalWeight);
    const secondConfidence = scoreToConfidence(second.totalWeight);
    const margin = Number((bestConfidence - secondConfidence).toFixed(2));
    const risk = scanRisk(text);

    if (best.totalWeight === 0) {
      return {
        label: "uncertain",
        confidence: 0.31,
        explanation: ["No deterministic high-intent or spam keyword matched."],
        ruleHits: [],
        riskScore: risk.riskScore,
        riskTerms: risk.riskTerms,
      };
    }

    if (best.label === "spam_low_quality" && bestConfidence >= 0.6) {
      return {
        label: "spam_low_quality",
        confidence: bestConfidence,
        explanation: [
          `Spam indicators matched (${best.hits.map((hit) => hit.matchedTerm).join(", ")}).`,
        ],
        ruleHits: best.hits,
        riskScore: risk.riskScore,
        riskTerms: risk.riskTerms,
      };
    }

    if (bestConfidence >= 0.74 && margin >= 0.15) {
      return {
        label: best.label,
        confidence: bestConfidence,
        explanation: [
          `Deterministic dictionary matched ${best.label} with ${best.hits.length} signal(s).`,
          `Confidence margin over next label: ${margin}.`,
        ],
        ruleHits: best.hits,
        riskScore: risk.riskScore,
        riskTerms: risk.riskTerms,
      };
    }

    return {
      label: "uncertain",
      confidence: Math.max(0.4, bestConfidence - 0.1),
      explanation: [
        `Signal overlap detected between labels. Best candidate: ${best.label}.`,
        `Low decision margin (${margin}) requires fallback review.`,
      ],
      ruleHits: best.hits,
      riskScore: risk.riskScore,
      riskTerms: risk.riskTerms,
    };
  }
}
