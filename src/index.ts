import { isReported, report } from "@punyts/core";
import Executor from "./Executor.js";
import Parser from "./Parser.js";
import { ExecuteOptions, CompiledExpression, ExpressionTree } from "./Types.js";

/** A duration in ms rounded to a tenth */
const since = (start: number) => Math.round((performance.now() - start) * 10) / 10;

/** The kind of an error, the bracketed name its message starts with; the rest may quote the expression, so it is not reported */
const errorKind = (error: unknown) => (error instanceof Error && /^\[[^\]]+\]/.exec(error.message)?.[0]) || "[Error]";

export default function Expression(expressionStr: string) {
    const tree = parseReported(expressionStr);

    return {
        original: expressionStr,
        variables: tree.variables,
        execute: (context: Object, options?: ExecuteOptions) => {
            //execute runs per binding and per render: while the category is off it costs one lookup
            if (!isReported("expression.execute")) {
                return Executor(tree.node, context, options);
            }
            const start = performance.now();
            try {
                const result = Executor(tree.node, context, options);
                report("expression.execute", "Executed an expression of %s in %s ms", [tree.variables.join(",") || "no variables", since(start)]);
                return result;
            }
            catch (error) {
                report("expression.execute", "Failed an expression of %s: %s", [tree.variables.join(",") || "no variables", errorKind(error)]);
                throw error;
            }
        }
    } as CompiledExpression;
}

/** Parses the expression, reporting the parse and a parse error by length, variables and kind, never the text */
function parseReported(expressionStr: string): ExpressionTree {
    if (!isReported("expression.parse")) {
        return Parser(expressionStr);
    }
    const start = performance.now();
    try {
        const tree = Parser(expressionStr);
        report("expression.parse", "Parsed an expression of %s characters with %s variables in %s ms", [expressionStr.length, tree.variables.length, since(start)]);
        return tree;
    }
    catch (error) {
        report("expression.parse", "Refused an expression of %s characters: %s", [expressionStr.length, errorKind(error)]);
        throw error;
    }
}

export type { CompiledExpression, ExecuteOptions } from "./Types.js";
