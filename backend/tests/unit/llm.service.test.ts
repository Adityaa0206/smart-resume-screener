import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => {
  class MockGoogleGenAI {
    models = { generateContent: mockGenerateContent };
    constructor(_options: { apiKey: string }) {}
  }
  return { GoogleGenAI: MockGoogleGenAI };
});

vi.mock("../../src/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/config")>();
  return {
    ...actual,
    config: { ...actual.config, geminiApiKey: "test-key", geminiModel: "gemini-test-model" },
    isDemoMode: () => false
  };
});

import { completeJson, LLMServiceError } from "../../src/services/llm.service";

const TestSchema = z.object({ foo: z.string() });

function geminiResponse(text: string) {
  return { text };
}

describe("completeJson", () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();
  });

  it("returns validated data on a well-formed first response", async () => {
    mockGenerateContent.mockResolvedValueOnce(geminiResponse(JSON.stringify({ foo: "bar" })));
    const result = await completeJson({ systemPrompt: "sys", userPrompt: "user", schema: TestSchema });
    expect(result).toEqual({ foo: "bar" });
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("throws LLMServiceError when the response is not valid JSON, after exhausting retries", async () => {
    mockGenerateContent.mockResolvedValue(geminiResponse("this is not json at all"));
    await expect(
      completeJson({ systemPrompt: "sys", userPrompt: "user", schema: TestSchema, maxValidationRetries: 1 })
    ).rejects.toThrow(LLMServiceError);
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it("retries once on schema validation failure and succeeds if the retry is valid", async () => {
    mockGenerateContent
      .mockResolvedValueOnce(geminiResponse(JSON.stringify({ wrongField: 123 })))
      .mockResolvedValueOnce(geminiResponse(JSON.stringify({ foo: "corrected" })));

    const result = await completeJson({
      systemPrompt: "sys",
      userPrompt: "user",
      schema: TestSchema,
      maxValidationRetries: 1
    });

    expect(result).toEqual({ foo: "corrected" });
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it("throws LLMServiceError if schema validation keeps failing past max retries", async () => {
    mockGenerateContent.mockResolvedValue(geminiResponse(JSON.stringify({ wrongField: 123 })));
    await expect(
      completeJson({ systemPrompt: "sys", userPrompt: "user", schema: TestSchema, maxValidationRetries: 1 })
    ).rejects.toThrow(LLMServiceError);
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it("throws LLMServiceError when the API call itself fails", async () => {
    mockGenerateContent.mockRejectedValue(new Error("connection reset"));
    await expect(
      completeJson({ systemPrompt: "sys", userPrompt: "user", schema: TestSchema, maxValidationRetries: 0 })
    ).rejects.toThrow(LLMServiceError);
  });

  it("throws LLMServiceError when the response has no content at all", async () => {
    mockGenerateContent.mockResolvedValue({ text: undefined });
    await expect(
      completeJson({ systemPrompt: "sys", userPrompt: "user", schema: TestSchema, maxValidationRetries: 0 })
    ).rejects.toThrow(LLMServiceError);
  });
});
