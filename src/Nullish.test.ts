import { describe, expect, it, vi } from 'vitest';
import Expression from "./index.js";
import Parser from "./Parser.js";

const run = (expression: string, context: object = {}) => Expression(expression).execute(context);

describe("Nullish (a ?? b) expressions", () => {
    it('should parse a ?? b into a nullish node with both sides', () => {
        // Arrange
        const expression = "$.a ?? 'none'";

        // Act
        const tree = Parser(expression);

        // Assert
        expect(tree.node).toEqual({
            type: "nullish",
            left: { type: "variable", path: "$.a" },
            right: { type: "literal", value: "none" }
        });
        expect(tree.variables).toEqual(["$.a"]);
    });

    it('should return the left side unless it is null or undefined', () => {
        // Arrange
        const expression = "$.a ?? 'fallback'";

        // Act / Assert
        expect(run(expression, { a: 0 })).toBe(0);
        expect(run(expression, { a: '' })).toBe('');
        expect(run(expression, { a: false })).toBe(false);
        expect(run(expression, { a: 'x' })).toBe('x');
        expect(run(expression, { a: null })).toBe('fallback');
        expect(run(expression, { a: undefined })).toBe('fallback');
        expect(run(expression, {})).toBe('fallback');
    });

    it('should evaluate the right side only when the left is null or undefined', () => {
        // Arrange
        const right = vi.fn(() => 'called');
        const expression = Expression("$.a ?? $.right()");

        // Act
        const kept = expression.execute({ a: 1, right });
        const taken = expression.execute({ a: null, right });

        // Assert
        expect(kept).toBe(1);
        expect(taken).toBe('called');
        expect(right).toHaveBeenCalledTimes(1);
    });

    it('should chain a ?? b ?? c to the first side that is not null or undefined', () => {
        // Arrange
        const expression = "$.a ?? $.b ?? $.c";

        // Act / Assert
        expect(run(expression, { a: null, b: undefined, c: 3 })).toBe(3);
        expect(run(expression, { a: null, b: 0, c: 3 })).toBe(0);
        expect(run(expression, { a: 'a', b: 0, c: 3 })).toBe('a');
        expect(run(expression, { a: null, b: null, c: null })).toBe(null);
    });

    it('should bind looser than comparisons and arithmetic and tighter than the ternary', () => {
        // Arrange
        const context = { a: null, b: 2 };

        // Act / Assert
        expect(run("$.a ?? $.b + 1", context)).toBe(3);
        expect(run("$.a ?? $.b > 1", context)).toBe(true);
        expect(run("$.a ?? $.b ? 'yes' : 'no'", context)).toBe('yes');
        expect(run("$.a ?? 0 ? 'yes' : 'no'", context)).toBe('no');
        expect(run("$.flag ? $.a ?? 'x' : 'y'", { flag: true, a: null })).toBe('x');
    });

    it('should work in a call argument, an array member, an object value and a group', () => {
        // Arrange
        const context = { a: null, b: 5, double: (n: number) => n * 2 };

        // Act / Assert
        expect(run("$.double($.a ?? $.b)", context)).toBe(10);
        expect(run("[$.a ?? 1, $.b ?? 1]", context)).toEqual([1, 5]);
        expect(run("{ v: $.a ?? 'x' }", context)).toEqual({ v: 'x' });
        expect(run("($.a ?? 1) * 3", context)).toBe(3);
    });

    it('should allow || and && beside ?? when either is in parentheses', () => {
        // Arrange
        const context = { a: null, b: 0, c: 'c' };

        // Act / Assert
        expect(run("($.a ?? $.b) || $.c", context)).toBe('c');
        expect(run("$.a ?? ($.b || $.c)", context)).toBe('c');
        expect(run("($.a || $.b) ?? $.c", context)).toBe(0);
        expect(run("$.c && ($.a ?? 'x')", context)).toBe('x');
    });

    it('should refuse ?? mixed with || or && without parentheses', () => {
        // Arrange
        const mixed = ["$.a ?? $.b || $.c", "$.a || $.b ?? $.c", "$.a && $.b ?? $.c", "$.a ?? $.b && $.c"];

        // Act / Assert
        for (const expression of mixed) {
            expect(() => Expression(expression)).toThrow(/^\[Invalid Nullish\] "\?\?" cannot be mixed with "\|\|" or "&&"/);
        }
    });

    it('should not take ?? inside a string or a regular expression for the operator', () => {
        // Arrange
        const context = { a: null };

        // Act / Assert
        expect(run("'a ?? b'", context)).toBe('a ?? b');
        expect(run("$.a ?? / ?? /", context)).toEqual(/ ?? /);
        expect(run("$.a ?? 'x ?? y'", context)).toBe('x ?? y');
    });
});
