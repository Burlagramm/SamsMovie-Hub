import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHAT_MODELS,
  CHAT_ROLE_PRESETS,
  DEFAULT_CHAT_MODEL,
  buildInteractionHistory,
  deriveThreadTitle,
  isValidChatModel,
  isValidRolePresetId,
  parseThreadIdParam,
  resolveSystemInstruction,
} from "../src/lib/chat-config.ts";

describe("chat-config helpers", () => {
  it("validates allowed Gemini models and rejects paid/unknown ids", () => {
    assert.equal(isValidChatModel(DEFAULT_CHAT_MODEL), true);
    assert.equal(isValidChatModel("gemini-helium"), true);
    assert.equal(isValidChatModel("gemini-3.5-flash-lite"), true);
    assert.equal(isValidChatModel("gemini-4-carbon"), false);
    assert.equal(isValidChatModel("unknown-model"), false);
    assert.equal(isValidChatModel(null), false);
    assert.equal(CHAT_MODELS.length, 2);
  });

  it("validates role presets and resolves system instructions", () => {
    for (const preset of CHAT_ROLE_PRESETS) {
      assert.equal(isValidRolePresetId(preset.id), true);
      assert.ok(preset.systemInstruction.length > 40);
    }
    assert.equal(isValidRolePresetId("custom"), true);
    assert.equal(isValidRolePresetId("hacker"), false);

    assert.equal(
      resolveSystemInstruction("custom", "  Always recommend silent films.  "),
      "Always recommend silent films.",
    );
    assert.equal(
      resolveSystemInstruction("curator", ""),
      CHAT_ROLE_PRESETS[0].systemInstruction,
    );
  });

  it("replays multi-turn PostgreSQL history in Interactions API format", () => {
    const history = [
      { senderRole: "user", content: "Suggest a noir film." },
      { senderRole: "assistant", content: "Try Chinatown (1974)." },
      { senderRole: "ignored", content: "Should be skipped." },
    ];
    const turns = buildInteractionHistory(history, "Something newer?");
    assert.deepEqual(turns, [
      { type: "user_input", content: [{ type: "text", text: "Suggest a noir film." }] },
      { type: "model_output", content: [{ type: "text", text: "Try Chinatown (1974)." }] },
      { type: "user_input", content: [{ type: "text", text: "Something newer?" }] },
    ]);
  });

  it("caps replayed history to maxTurns including latest user turn", () => {
    const prior = Array.from({ length: 10 }, (_, idx) => ({
      senderRole: idx % 2 === 0 ? "user" : "assistant",
      content: `Turn ${idx}`,
    }));
    const turns = buildInteractionHistory(prior, "Latest", 4);
    assert.equal(turns.length, 4);
    assert.equal(turns[0].content[0].text, "Turn 7");
    assert.equal(turns[3].content[0].text, "Latest");
  });

  it("derives readable thread titles and parses positive numeric thread ids", () => {
    assert.equal(deriveThreadTitle("  Plan a double feature  "), "Plan a double feature");
    const longTitle = deriveThreadTitle(
      "Recommend three slow-burn mystery thrillers directed by Denis Villeneuve or David Fincher",
    );
    assert.ok(longTitle.endsWith("..."));
    assert.ok(longTitle.length <= 60);

    assert.equal(parseThreadIdParam("42"), 42);
    assert.equal(parseThreadIdParam("0"), null);
    assert.equal(parseThreadIdParam("-5"), null);
    assert.equal(parseThreadIdParam("12abc"), null);
    assert.equal(parseThreadIdParam("1.5"), null);
  });
});
