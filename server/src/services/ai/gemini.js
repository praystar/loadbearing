import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { workflowBody } from '../../validation/schemas.js';

// Gemini takes a subset of JSON Schema, so the $schema keyword is left out.
const { $schema, ...shape } = z.toJSONSchema(workflowBody, { io: 'input' });
export const answerShape = shape;

/**
 * Returns a function that sends a prompt to Gemini and gives back the parsed JSON it answers with,
 * or null when no API key is set, which turns the AI drafting feature off.
 */
export function createGeminiWriter({ apiKey, model }) {
  if (!apiKey) return null;
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 20_000 } });
  return async function writeDraft(prompt) {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', responseJsonSchema: answerShape, temperature: 0.4 },
    });
    return JSON.parse(response.text ?? '');
  };
}
