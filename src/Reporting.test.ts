import { addListener, clearListeners, setCategories } from "@punyts/core";
import { afterEach, describe, expect, it } from "vitest";
import Expression from "./index.js";

interface Entry {
    category: string;
    message: string;
    details: unknown;
}

describe("Reporting", () => {
    afterEach(() => {
        setCategories(["info", "error", "stack"]);
        clearListeners();
    });

    it("should report parses, parse errors and executions under expression.* with variables, kinds and durations and no values", () => {
        // Arrange
        const entries: Entry[] = [];
        setCategories(["expression.*"]);
        addListener((_timestamp, category, message, details) => entries.push({ category, message, details }), ["expression.*"]);

        // Act
        const expression = Expression("$.user.name + ' secret-literal'");
        expression.execute({ user: { name: "secret-name-value" } });
        expect(() => Expression("{ secret-key }")).toThrow();
        expect(() => Expression("$.missing").execute({}, { quiet: false })).toThrow();

        // Assert
        const lines = entries.map((entry) => `${entry.category} ${entry.message}`);
        expect(lines).toContainEqual(expect.stringMatching(/^expression\.parse Parsed an expression of 31 characters with 1 variables in [0-9.]+ ms$/));
        expect(lines).toContainEqual(expect.stringMatching(/^expression\.execute Executed an expression of \$\.user\.name in [0-9.]+ ms$/));
        expect(lines).toContain("expression.parse Refused an expression of 14 characters: [Invalid Object]");
        expect(lines).toContain("expression.execute Failed an expression of $.missing: [Variable not Found]");
        expect(JSON.stringify(entries)).not.toContain("secret");
    });

    it("should report nothing while the expression categories are off", () => {
        // Arrange
        const entries: Entry[] = [];
        setCategories(["info", "error"]);
        addListener((_timestamp, category, message, details) => entries.push({ category, message, details }), ["all"]);

        // Act
        Expression("$.a + 1").execute({ a: 1 });

        // Assert
        expect(entries).toEqual([]);
    });
});
