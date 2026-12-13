import { describe, expect, it } from 'vitest';
import Expression from "./index.js";

const run = (expression: string, context: object = {}) => Expression(expression).execute(context, { quiet: false });

describe("Negate", () => {
    it('should negate a path, a group and a call', () => {
        // Arrange
        const context = { a: 3, list: [1, 2], sum: (items: number[]) => items.reduce((total, item) => total + item, 0) };

        // Act / Assert
        expect(run("-$.a", context)).toBe(-3);
        expect(run("-($.a + 1)", context)).toBe(-4);
        expect(run("-sum($.list)", context)).toBe(-3);
    });

    it('should bind tighter than any operator and keep a number literal its own sign', () => {
        // Arrange
        const context = { a: 3 };

        // Act / Assert
        expect(run("-$.a * 2", context)).toBe(-6);
        expect(run("2 * -$.a", context)).toBe(-6);
        expect(run("-$.a - 1", context)).toBe(-4);
        expect(run("1 - -$.a", context)).toBe(4);
        expect(run("-5")).toBe(-5);
        expect(run("-$.a ** 2", context)).toBe(9);
    });
});
