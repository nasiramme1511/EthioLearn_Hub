import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeFeature: vi.fn(),
  releaseFeature: vi.fn(),
  findConversation: vi.fn(),
  getRecentProgress: vi.fn(),
  saveConversation: vi.fn(),
}));

vi.mock("@/modules/subscriptions/services/entitlement-service", () => ({
  consumeFeature: mocks.consumeFeature,
  releaseFeature: mocks.releaseFeature,
  FEATURE_KEYS: { aiMessagesPerDay: "ai.messagesPerDay" },
}));
vi.mock("@/modules/ai/repositories/assistant-repository", () => ({
  findConversation: mocks.findConversation,
  getRecentProgress: mocks.getRecentProgress,
  saveConversation: mocks.saveConversation,
}));

import { askStudyAssistant } from "@/modules/ai/services/assistant-service";
import type { AIProvider } from "@/lib/ai/provider";

const provider: AIProvider = {
  model: "test-model",
  complete: vi.fn().mockResolvedValue("A clear study explanation."),
};

describe("AI assistant service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.consumeFeature.mockResolvedValue({});
    mocks.releaseFeature.mockResolvedValue(undefined);
    mocks.findConversation.mockResolvedValue(null);
    mocks.getRecentProgress.mockResolvedValue([]);
    mocks.saveConversation.mockResolvedValue({ conversationId: "conversation-id" });
    vi.mocked(provider.complete).mockResolvedValue("A clear study explanation.");
  });

  it("labels generated study content and persists it as a non-official response", async () => {
    const result = await askStudyAssistant("user-id", {
      action: "EXPLAIN",
      prompt: "Explain photosynthesis",
    }, provider);

    expect(result).toMatchObject({
      conversationId: "conversation-id",
      isAiGenerated: true,
      isOfficial: false,
      response: expect.stringContaining("AI-generated study support - not official examination content."),
    });
    expect(mocks.consumeFeature).toHaveBeenCalledWith(
      "user-id",
      "ai.messagesPerDay",
      expect.any(String),
    );
    expect(mocks.saveConversation).toHaveBeenCalledWith(expect.objectContaining({
      assistantContent: expect.stringContaining("A clear study explanation."),
      contextType: "EXPLAIN",
      model: "test-model",
    }));
    expect(mocks.releaseFeature).not.toHaveBeenCalled();
  });

  it("releases the reserved daily quota when the provider fails", async () => {
    vi.mocked(provider.complete).mockRejectedValue(new Error("provider unavailable"));

    await expect(askStudyAssistant("user-id", {
      action: "PRACTICE",
      prompt: "Generate practice about algebra",
    }, provider)).rejects.toMatchObject({ status: 409 });
    expect(mocks.releaseFeature).toHaveBeenCalledWith(
      "user-id",
      "ai.messagesPerDay",
      expect.any(String),
    );
    expect(mocks.saveConversation).not.toHaveBeenCalled();
  });

  it("does not allow a conversation owned by a different user", async () => {
    mocks.findConversation.mockResolvedValue(null);

    await expect(askStudyAssistant("user-id", {
      action: "EXPLAIN",
      prompt: "Explain this concept",
      conversationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    }, provider)).rejects.toMatchObject({ status: 404 });
    expect(mocks.consumeFeature).not.toHaveBeenCalled();
  });
});
