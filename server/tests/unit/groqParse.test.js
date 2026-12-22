/**
 * LLMs don't always return clean JSON: they wrap it in ```json fences, add a
 * sentence before it, or leave trailing commas. These tests pin down the
 * parser's tolerance so a refactor can't silently break it.
 */
const { tryParseJSONResponse } = require("../../services/ai/groqClient");

describe("tryParseJSONResponse", () => {
    it("parses clean JSON", () => {
        expect(tryParseJSONResponse('[{"q":1}]')).toEqual([{ q: 1 }]);
    });

    it("strips markdown code fences", () => {
        expect(tryParseJSONResponse('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
    });

    it("extracts JSON surrounded by chatter", () => {
        expect(tryParseJSONResponse("Sure! Here you go:\n[1, 2, 3]\nHope that helps.")).toEqual([1, 2, 3]);
    });

    it("tolerates trailing commas", () => {
        expect(tryParseJSONResponse('{"a": [1, 2,],}')).toEqual({ a: [1, 2] });
    });

    it("returns null for text that contains no JSON", () => {
        expect(tryParseJSONResponse("I cannot help with that.")).toBeNull();
    });
});
