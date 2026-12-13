# Changelog

## Unreleased
- **Unary minus on any operand.** `-$.a`, `-($.a + 1)` and `-sum($.list)` negate their operand (a `negate` node, `NegateNode`); before, only a number literal could take a minus. It binds tighter than `*` and the other binary operators, and `-$.a ** 2` is `(-$.a) ** 2`. Version 1.6.0. Test: `src/Negate.test.ts`.
- **Licensed under Apache-2.0 instead of MIT.** Apache-2.0 is as permissive as MIT and adds a patent grant. Releases
  before this one remain under MIT.
- **`||` and `&&` inside call arguments.** Fix: a chain was split at every `||` and `&&` in the text, so `$.f($.a || $.b)` failed to parse and `$.f($.a ?? $.b || $.c)` gave `[Invalid Expression]` instead of `[Invalid Nullish]`. A chain is now split only outside parentheses, brackets, braces, strings and regular expression literals (`findLogicals`), and an argument, array member or object value may hold its own chain. Tests: `Grammar.test.ts`, "should keep a || or && chain inside a call argument whole", "should not split at a || or && inside an array, an object, a string or a regular expression literal", "should refuse ?? mixed with || inside a call argument as [Invalid Nullish]".
- **Regular expression matches without `g`.** Fix: `$.s /colou?r/` threw "matchAll called with a non-global RegExp". Without `g` a match gives the first match or `null`, as `String.prototype.match`; with `g` it still gives an iterator of every match, as `matchAll`. Tests: `Grammar.test.ts`, "should give the first match or null for a regular expression without g", "should give an iterator of every match for a regular expression with g", "should use a match without g as a condition".
- **The `??` nullish operator.** `a ?? b` is `a` unless it is `null` or `undefined`, then `b`, which is evaluated only then (a `nullish` node, `NullishNode`). It binds looser than comparisons and tighter than the ternary, chains (`a ?? b ?? c`) and works in arguments, array members, object values and groups. Mixed with `&&` or `||` without parentheses it is a parse error (`[Invalid Nullish]`), as in JavaScript. `$.a ?? $.b` used to throw. Tests: `src/Nullish.test.ts`, and `src/Ternary.test.ts` ("should not treat an unspaced ? or ?? as a ternary").
- **A step into a call's result.** `at($.prices, 'mug').cost`, `f(x).items[1]` and `f(x)['a key']` read a field of
  what the call returns (a `member` node); `__proto__`, `constructor` and `prototype` steps read nothing. Tests:
  `src/Executor.test.ts` ("should read a field, an index and a quoted key of what a call returns").
- **Array literals concatenate.** Fix: `[] + [1]` and `[1] + [2]` threw "does not fit any expression patterns"; an expression is read as an array literal only when its first `[` closes at its end (`isArrayLiteral`). Test: `Grammar.test.ts`, "should read [] + [1] and [1] + [2] as a concatenation of two arrays, not one array".
- **Literals are read without evaluation.** Strings, numbers, `true`, `false`, `null` and `undefined` are read by a literal parser (`literalValue`, `unescapeString`) instead of `Function`; a string keeps the escapes of JavaScript (`\n`, `\t`, `\uXXXX`, `\u{…}`, `\xXX`, quotes, line continuations) and a template is kept as text. Test: `Grammar.test.ts`, "Literals without evaluation".
- **Prototype steps are refused.** Fix: a path step `__proto__`, `constructor` or `prototype` reads `undefined`, so an expression cannot reach an object's prototype or its constructor. Test: `Grammar.test.ts`, "should not read __proto__, constructor or prototype steps".
- **Empty array literals.** `[]` and `[ ]` build an empty array alone, as an array member, as a call argument and on the right of `isin`. Fix: they threw "does not fit any expression patterns" before. Test: `Grammar.test.ts`, "should build an empty array from [] alone, as a member, as an argument and on the right of isin".
- **Reporting under `expression.*`.** `expression.parse` reports each parse (the expression's length, its variable count and the duration) and each refused parse (the length and the error's kind, such as `[Invalid Object]`); `expression.execute` reports each execution (its variable paths and the duration) and each failed one (the error's kind). Neither reports the expression's text, a literal or a result. Execute checks `isReported` first, so it costs one lookup while the category is off. Tests: `Reporting.test.ts`, "should report parses, parse errors and executions under expression.* with variables, kinds and durations and no values", "should report nothing while the expression categories are off".
- **`ExecuteOptions.callable`.** A call whose callee's value is not a function asks `callable(value, path)` for the function to call, such as the code behind a pointer `{ fn: <GUID> }` at `$.functions.host.<name>`; undefined fails the call as before, and a function value is called without asking. Tests: `Executor.test.ts`, "should call the function callable gives for a callee whose value is not a function", "should fail as before when callable gives no function, and not ask it for a function value".
- **`+++` removed; `+` concatenates.** `+` decides by its operands: arrays concatenate, a string on either side concatenates (with `null` or `undefined` as `""`), and numbers add. It has the precedence of addition, so `'x:' + $.n > 2` now compares (it used to be `'x:' +++ ($.n > 2)`): wrap a comparison in parentheses to concatenate its result. An expression that still uses `+++` throws a parse error that points to `+`. The `concat` node type and `ConcatNode` are gone. Breaking.

## 1.5.1
- **Nested calls.** A function argument may itself be a call: `coalesce(max($.items, 'n'), 0)` and `empty(trim($.name))` parse. Arguments are split on commas outside any group, so commas inside nested calls, arrays and objects stay with their argument. These threw "does not fit any expression patterns" before.

## 1.5.0
- **Left-to-right associativity.** Binary operators of equal precedence associate left to right, as in JavaScript: `$.a / $.b * 100` is `($.a / $.b) * 100` (was `$.a / ($.b * 100)`) and `$.a - $.b + 1` is `($.a - $.b) + 1` (was `$.a - ($.b + 1)`). `*`, `/` and `%` share a level, as do `+` and `-` and the shifts; `**` is right-associative. Breaking for expressions that relied on the old right-to-left grouping.
- **Comparisons follow JavaScript precedence.** Arithmetic binds tighter than a comparison (`$.a + 1 > $.b` compares the sum; it used to evaluate to the sum), relational comparisons bind tighter than equality, and comparison chains such as `$.a == $.b == false` parse and associate left to right.
- A `+` or `-` where an operand is expected is a sign, so `$.a * -1` and `$.a - -1` evaluate instead of throwing.

## 1.4.0
- **Grouping and precedence.** Parenthesised groups work everywhere an expression does, including iterator filters. Precedence follows JavaScript: `!` binds tightest (`!$.n > 2` is `(!$.n) > 2`), then arithmetic, comparisons, `&&`, `||` and the ternary; `&&` and `||` return the operand values (`0 && 10` is `0`). Breaking for expressions that relied on a leading `!` negating a whole comparison or on `&&` returning `undefined` (AMM-1646).
- Fixed an infinite loop parsing `($.a || $.b) && $.c`.

## 1.3.0
- The `?:` ternary operator.

## 1.2.0
- JavaScript-style object literals.
