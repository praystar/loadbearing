import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { answerShape, createGeminiWriter } from '../src/services/ai/gemini.js';

describe('the Gemini writer', () => {
  it('is off without an API key', () => {
    assert.equal(createGeminiWriter({ apiKey: '', model: 'any' }), null);
  });

  it('sends a plain schema, without the $schema keyword Gemini does not take', () => {
    assert.equal('$schema' in answerShape, false);
    assert.deepEqual(answerShape.required, ['name', 'steps']);
  });
});
