import { describe, expect, it } from 'vitest';
import Expression from "./index.js";

const run = (expression: string, context: object = {}) => Expression(expression).execute(context, { quiet: false });

const drain = (iterator: { next: () => any }) => {
    const rows: any[] = [];
    for (let row = iterator.next(); row !== undefined; row = iterator.next()) {
        rows.push(row);
    }
    return rows;
};

const people = () => [
    { name: 'Cara', age: 3 },
    { name: 'Abe', age: 1 },
    { name: 'Bo', age: 2 }
];

describe("Grammar characterisation: precedence without parentheses", () => {
    it('should bind && tighter than || (truthy results)', () => {
        // Arrange
        const context = { a: 1, b: 0, c: 'x', d: null };

        // Act / Assert
        expect(run("$.a || $.b && $.d", context)).toBe(1);
        expect(run("$.b || $.a && $.c", context)).toBe('x');
        expect(run("$.b && $.a || $.c", context)).toBe('x');
        expect(run("$.a && $.b || $.c", context)).toBe('x');
    });

    it('should return the last value of a truthy && chain and || short circuits on the first truthy value', () => {
        // Act / Assert
        expect(run("$.a && $.c", { a: 1, c: 'x' })).toBe('x');
        expect(run("$.a || $.c", { a: 'first', c: 'x' })).toBe('first');
        expect(run("$.a || $.c", { a: 0, c: 'x' })).toBe('x');
    });

    it('should return the JavaScript operand value of a && and || chain', () => {
        // Act / Assert
        expect(run("$.a && $.c", { a: 0, c: 'x' })).toBe(0);
        expect(run("!$.a && $.c", { a: 1, c: 'x' })).toBe(false);
        expect(run("$.b || $.d && $.c", { b: 0, d: null, c: 'x' })).toBeNull();
        expect(run("$.d || $.b && $.c", { b: 0, d: null, c: 'x' })).toBe(0);
        expect(run("$.a || $.b", { a: 0, b: '' })).toBe('');
        expect(run("$.a && $.b && $.c", { a: 1, b: 0, c: 'x' })).toBe(0);
        expect(run("$.a && $.b || $.c && $.d", { a: 1, b: 1, c: 1, d: 'last' })).toBe(1);
    });

    it('should bind ! tighter than a comparison, as in JavaScript', () => {
        // Act / Assert
        expect(run("!$.n > 2", { n: 3 })).toBe(false);
        expect(run("!$.n > 2", { n: 0 })).toBe(false);
        expect(run("!$.a === true", { a: 1 })).toBe(false);
        expect(run("!$.a === false", { a: 1 })).toBe(true);
        expect(run("!!$.a === true", { a: 1 })).toBe(true);
        expect(run("!$.a isin [true]", { a: 0 })).toBe(true);
    });

    it('should bind ! tighter than an arithmetic operator', () => {
        // Act / Assert
        expect(run("!$.a + 1", { a: 0 })).toBe(2);
        expect(run("!$.fn($.a + 1)", { a: 1, fn: (x: number) => x - 2 })).toBe(true);
    });

    it('should negate the whole comparison only when it is grouped', () => {
        // Act / Assert
        expect(run("!($.n > 2)", { n: 3 })).toBe(false);
        expect(run("!($.n > 2)", { n: 0 })).toBe(true);
        expect(run("!($.a isin [1, 2])", { a: 1 })).toBe(false);
    });

    it('should bind a comparison tighter than && and ||', () => {
        // Act / Assert
        expect(run("$.n > 2 && $.n < 5", { n: 3 })).toBe(true);
        expect(run("$.n > 2 && $.n < 5", { n: 7 })).toBe(false);
        expect(run("$.n > 2 || $.n < 1 && false", { n: 3 })).toBe(true);
    });

    it('should bind && and || tighter than a ternary and nest a ternary in the alternate', () => {
        // Act / Assert
        expect(run("$.a || $.b ? 'yes' : 'no'", { a: 0, b: 1 })).toBe('yes');
        expect(run("$.a ? 'p' : $.b ? 'q' : 'r'", { a: 0, b: 1 })).toBe('q');
        expect(run("$.a ? 'p' : $.b ? 'q' : 'r'", { a: 0, b: 0 })).toBe('r');
    });
});

describe("Parenthesised groups", () => {
    it('should return the value of a group', () => {
        // Act / Assert
        expect(run("($.a)", { a: 1 })).toBe(1);
        expect(run("(($.a))", { a: 1 })).toBe(1);
    });

    it('should override the && over || precedence', () => {
        // Arrange
        const context = { a: 1, b: 0, c: 'x', d: 0 };

        // Act / Assert
        expect(run("$.a || $.b && $.d", context)).toBe(1);
        expect(!!run("($.a || $.b) && $.d", context)).toBe(false);
        expect(!!run("($.b || $.a) && $.c", context)).toBe(true);
        expect(run("$.a && ($.b || $.c)", context)).toBe('x');
        expect(!!run("$.b && ($.a || $.c)", context)).toBe(false);
    });

    it('should group comparisons', () => {
        // Act / Assert
        expect(run("($.n > 2) && ($.n < 5)", { n: 3 })).toBe(true);
        expect(run("($.n > 2) && ($.n < 5)", { n: 9 })).toBe(false);
        expect(run("$.s/^(x|y)$/g && ($.n > 2)", { s: 'x', n: 3 })).toBe(true);
    });

    it('should negate a group with !', () => {
        // Act / Assert
        expect(run("!($.a && $.b)", { a: 1, b: 0 })).toBe(true);
        expect(run("!($.a || $.b)", { a: 1, b: 0 })).toBe(false);
        expect(run("!($.a || $.b) || $.c", { a: 1, b: 0, c: 'x' })).toBe('x');
        expect(run("!!($.a)", { a: 1 })).toBe(true);
    });

    it('should group a test, a branch and an operand of a ternary', () => {
        // Act / Assert
        expect(run("($.a || $.b) ? 'yes' : 'no'", { a: 0, b: 1 })).toBe('yes');
        expect(run("$.a ? ($.b || 'f') : 'z'", { a: 1, b: 0 })).toBe('f');
        expect(run("($.a ? 1 : 2) + 1", { a: 0 })).toBe(3);
    });

    it('should group arithmetic', () => {
        // Act / Assert
        expect(run("$.n * ($.n + 1)", { n: 3 })).toBe(12);
        expect(run("($.n + 1) * $.n", { n: 3 })).toBe(12);
        expect(run("($.n + 1) > 3", { n: 3 })).toBe(true);
        expect(run("$.n / ($.a + 1)", { n: 3, a: 1 })).toBe(1.5);
    });

    it('should group inside a function argument, an array member and an object value', () => {
        // Act / Assert
        expect(run("$.fn(($.n))", { n: 3, fn: (x: number) => x * 2 })).toBe(6);
        expect(run("[($.a || $.b), 1]", { a: 0, b: 4 })).toEqual([4, 1]);
        expect(run("{ok: ($.n > 2) && ($.n < 5)}", { n: 3 })).toEqual({ ok: true });
    });

    it('should not take a call argument list or a bind for a group', () => {
        // Arrange
        const fn = (x: number) => x + 1;

        // Act
        const called = run("$.fn($.n)", { n: 1, fn });
        const bound = run("($.n)=>$.fn", { n: 1, fn });

        // Assert
        expect(called).toBe(2);
        expect(bound()).toBe(2);
    });

    it('should keep parentheses inside a regular expression literal', () => {
        // Act / Assert
        expect(Array.from(run("$.s/^(x|y)$/g", { s: 'y' }))).toHaveLength(1);
    });

    it('should collect the variables used inside a group', () => {
        // Act
        const expr = Expression("($.a || $.b) && $.c");

        // Assert
        expect(expr.variables).toEqual(expect.arrayContaining(['$.a', '$.b', '$.c']));
    });
});

describe("Parenthesised groups and chains inside an iterator filter", () => {
    it('should apply a parenthesised || group and an && in a filter', () => {
        // Arrange
        const expr = Expression("$k,$i,$v in $.list filter ($v.age === 1 || $v.age === 3) && $v.name !== 'Cara'");

        // Act
        const rows = drain(expr.execute({ list: people() }, { quiet: false }));

        // Assert
        expect(rows.map((row) => row.$v.name)).toEqual(['Abe']);
    });

    it('should apply a negated group in a filter after a sort', () => {
        // Arrange
        const expr = Expression("$k,$i,$v in $.list sort $v.age desc filter !($v.age > 2 || $v.name === 'Abe')");

        // Act
        const rows = drain(expr.execute({ list: people() }, { quiet: false }));

        // Assert
        expect(rows.map((row) => row.$v.name)).toEqual(['Bo']);
    });

    it('should apply a ternary with grouped parts in a filter', () => {
        // Arrange
        const expr = Expression("$k,$i,$v in $.list filter $.strict ? ($v.age > 1 && $v.age < 3) : ($v.age > 0)");

        // Act
        const strict = drain(expr.execute({ strict: true, list: people() }, { quiet: false }));
        const loose = drain(expr.execute({ strict: false, list: people() }, { quiet: false }));

        // Assert
        expect(strict.map((row) => row.$v.name)).toEqual(['Bo']);
        expect(loose).toHaveLength(3);
    });
});

describe("Empty literals", () => {
    it('should build an empty array from [] alone, as a member, as an argument and on the right of isin', () => {
        // Arrange
        const size = (value: unknown[]) => value.length;

        // Act
        const alone = run("[]");
        const spaced = run("[ ]");
        const nested = run("[[], 1]");
        const argument = run("$.size([])", { size });
        const isin = run("$.x isin []", { x: 'a' });

        // Assert
        expect(alone).toEqual([]);
        expect(spaced).toEqual([]);
        expect(nested).toEqual([[], 1]);
        expect(argument).toBe(0);
        expect(isin).toBe(false);
    });
});

describe("Array literals beside an operator", () => {
    it('should read [] + [1] and [1] + [2] as a concatenation of two arrays, not one array', () => {
        // Act
        const empty = run("[] + [1]");
        const both = run("[1] + [2]");
        const compared = run("[1, 2] == [3]");

        // Assert
        expect(empty).toEqual([1]);
        expect(both).toEqual([1, 2]);
        expect(compared).toBe(false);
    });
});

describe("Literals without evaluation", () => {
    it('should read numbers, words and strings with their escapes', () => {
        // Act
        const values = [
            run("0x1f"), run("-0b101"), run("0o17"), run("1.5e3"), run("-Infinity"),
            run("true"), run("null"), run("undefined")
        ];
        const escaped = run(String.raw`'a\'b\nA\x42\u{1F600}'`);
        const quote = run(`'say "hi"'`);
        const template = run("`${1 + 1}`");

        // Assert
        expect(values).toEqual([31, -5, 15, 1500, -Infinity, true, null, undefined]);
        expect(escaped).toBe("a'b\nAB\u{1F600}");
        expect(quote).toBe('say "hi"');
        expect(template).toBe("${1 + 1}");
    });
});

describe("Paths into a prototype", () => {
    it('should not read __proto__, constructor or prototype steps', () => {
        // Arrange
        const context = { o: { a: 1 }, f: function named() {} };

        // Act
        const proto = Expression("$.o['__proto__']").execute(context, { quiet: true });
        const dotted = Expression("$.o.__proto__").execute(context, { quiet: true });
        const constructor = Expression("$.o.constructor").execute(context, { quiet: true });
        const prototype = Expression("$.f.prototype").execute(context, { quiet: true });
        const own = Expression("$.o.a").execute(context, { quiet: true });

        // Assert
        expect([proto, dotted, constructor, prototype]).toEqual([undefined, undefined, undefined, undefined]);
        expect(own).toBe(1);
    });
});

describe("Grammar: || and && inside call arguments", () => {
    it('should keep a || or && chain inside a call argument whole', () => {
        // Arrange
        const f = (x: unknown) => [x];
        const context = { f, a: 0, b: 4, c: 'x' };

        // Act
        const or = run("$.f($.a || $.b)", context);
        const and = run("$.f($.b && $.c)", context);
        const twoArgs = run("$.g($.a || $.b, $.b && $.c)", { ...context, g: (x: unknown, y: unknown) => [x, y] });
        const outside = run("$.f($.a || $.b) && $.c", context);

        // Assert
        expect(or).toEqual([4]);
        expect(and).toEqual(['x']);
        expect(twoArgs).toEqual([4, 'x']);
        expect(outside).toBe('x');
    });

    it('should not split at a || or && inside an array, an object, a string or a regular expression literal', () => {
        // Arrange
        const context = { f: (...args: unknown[]) => args, a: 0, b: 4, s: 'a||b' };

        // Act
        const array = run("$.f([$.a || $.b, 1])", context);
        const object = run("$.f({ v: $.a || $.b })", context);
        const string = run("$.f('x || y') || $.a", context);
        const regex = run("$.s /a\\|\\|b/ || $.a", context);

        // Assert
        expect(array).toEqual([[4, 1]]);
        expect(object).toEqual([{ v: 4 }]);
        expect(string).toEqual(['x || y']);
        expect(regex?.[0]).toBe('a||b');
    });

    it('should refuse ?? mixed with || inside a call argument as [Invalid Nullish]', () => {
        // Act / Assert
        expect(() => Expression("$.f($.a ?? $.b || $.c)")).toThrow("[Invalid Nullish]");
    });
});

describe("Grammar: regular expression matches", () => {
    it('should give the first match or null for a regular expression without g', () => {
        // Act
        const found = run("$.s /colou?r/", { s: 'a colour and a color' });
        const missing = run("$.s /colou?r/", { s: 'grey' });
        const grouped = run("$.s /(\\d+)-(\\d+)/", { s: 'pages 3-7' });

        // Assert
        expect(found?.[0]).toBe('colour');
        expect(found?.index).toBe(2);
        expect(missing).toBeNull();
        expect([grouped?.[1], grouped?.[2]]).toEqual(['3', '7']);
    });

    it('should give an iterator of every match for a regular expression with g', () => {
        // Act
        const matches = run("$.s /colou?r/g", { s: 'a colour and a color' });

        // Assert
        expect([...matches].map((m: RegExpMatchArray) => m[0])).toEqual(['colour', 'color']);
    });

    it('should use a match without g as a condition', () => {
        // Act / Assert
        expect(run("$.s /^x/ ? 'yes' : 'no'", { s: 'xy' })).toBe('yes');
        expect(run("$.s /^x/ ? 'yes' : 'no'", { s: 'yx' })).toBe('no');
    });
});
