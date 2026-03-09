import assert from "node:assert/strict";
import test from "node:test";

import { DeterministicIntentClassifier } from "../../src/modules/intent-approval/intent/deterministic-intent-classifier";

test("classifies obvious price inquiry deterministically", () => {
  const classifier = new DeterministicIntentClassifier();
  const result = classifier.classify("How much does this package cost?");

  assert.equal(result.label, "price_inquiry");
  assert.ok(result.confidence >= 0.74);
});

test("classifies obvious booking inquiry deterministically", () => {
  const classifier = new DeterministicIntentClassifier();
  const result = classifier.classify("Can I book a demo for tomorrow?");

  assert.equal(result.label, "booking_inquiry");
  assert.ok(result.confidence >= 0.74);
});

test("classifies obvious product detail inquiry deterministically", () => {
  const classifier = new DeterministicIntentClassifier();
  const result = classifier.classify("Can you send details and the link?");

  assert.equal(result.label, "product_detail_inquiry");
  assert.ok(result.confidence >= 0.74);
});

test("routes mixed signals to uncertain", () => {
  const classifier = new DeterministicIntentClassifier();
  const result = classifier.classify("details and pricing please");

  assert.equal(result.label, "uncertain");
});
