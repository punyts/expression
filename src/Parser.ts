import { 
    ExpressionTree, 
    TypeNode, 
    ExpressionNode, 
    ChainNode, 
    ConditionalNode, 
    IteratorNode, 
    SortDirection, 
    LiteralNode, 
    VariableNode, 
    FuncNode, 
    ArrayNode, 
    ObjectNode, 
    RegExpMatchNode, 
    RegExpNode, 
    NotNode, 
    NegateNode, 
    OperatorNode,
    LogicalNode,
    TernaryNode,
    MemberNode,
    NullishNode
} from "./Types.js";

/**
* A regular expression pattern to match literal expressions
* @property
*/
const BIND_FUNC_PATT = /^\(([^)]+)\) ?=> ?([A-Za-z0-9$.,"`'\[\]_\<\>]+)$/;
/**
* A regular expression pattern to match an unquoted object literal key
* @property
*/
const OBJ_KEY_PATT = /^(?:[A-Za-z_$][A-Za-z0-9_$]*|[0-9]+)$/;
/**
* A regular expression pattern to match a quoted (placeholder) object literal key
* @property
*/
const OBJ_STRING_KEY_PATT = /^"<([0-9]+)>"$/;
/**
* The closing character for each grouping character
* @field
*/
const GROUP_PAIRS: Record<string, string> = {
    "{": "}"
    , "[": "]"
    , "(": ")"
};
/**
* A regular expression pattern to match the "=>" that follows the parentheses of a bind expression
* @property
*/
const BIND_ARROW_PATT = /^\s*=>/;
/**
* A regular expression pattern to match a parenthesised group placeholder
* @property
*/
const GROUP_PLACEHOLDER_PATT = /^<g([0-9]+)>$/;
/**
* A regular expression pattern to match a regular expression literal at the current position
* @property
*/
const REGEXP_LITERAL_PATT = /\/(?:[^\/\\\n]|\\.)+\/[gimyusd]*/y;
/**
* A regular expression pattern to match the character before a "(" that makes it the argument list of a call
* @property
*/
const CALL_PAREN_PATT = /[A-Za-z0-9_$\]]/;
/**
* A regular expression pattern to match array patterns in expressions
* @property
*/
const ARRAY_PATT = /^\[(.*)\]$/;
/**
* A regular expression pattern to match type patterns in expressions
* @property
*/
const TYPE_PATT = /^\[([a-z]+)\]$/;
/**
* A regular expression pattern for matching the regexp pattern
* @property
*/
const REGEXP_PATT = /^(?<!\/)\/(.+)(?<!\/)\/([gimyusd]*)$/;
/**
* A regular expression pattern for matching a regexp match pattern
* @property
*/
const MATCH_PATT = /^([\-A-Za-z0-9$.,()\[\]_\ '"`]+)(?:(?<!\/)\/(.+)(?<!\/)\/([gimyusd]*))$/;
/**
* A regular expression pattern for matching not and not not
* @property
*/
const NOT_PATT = /^([!]{1,2})(.+)$/;
/** A leading "-" before an operand that is no number literal: "-$.a", "-(1 + 2)", "-sum($.list)" */
const NEGATE_PATT = /^-\s*(.+)$/;
/**
* A regular expression pattern to match iterator expressions
* @property
*/
const ITER_PATT = /^([A-Za-z0-9$_]+)(?:, ?([A-Za-z0-9$_]+))?(?:, ?([A-Za-z0-9$_]+))? (in|for) (.+?)(?: sort ([A-z0-9$._\[\]]+)(?: (desc|asc))?)?(?: filter (.+))?$/i;
/**
* A regular expression pattern to match literal expressions
* @property
*/
const LITERAL_PATT = /^(?:'[^']*'|"[^"]*"|`[^`]*`|[-]?(?:0b[0-1]+|0x[0-9a-f]+|0o[0-8]+|[0-9]+(?:[.][0-9]+)?(?:e[-]?[0-9]+)?|Infinity)|true|false|null|undefined)$/;
/**
* A regular expression pattern to match string literal expressions
* @property
*/
const STRING_PATT = /(?<![\\])[']((?:[^']|[\\'])*?)(?<![\\])[']|(?<![\\])[`]((?:[^`]|[\`])*?)(?<![\\])[`]|(?<![\\])["]((?:[^"]|[\\"])*?)(?<![\\])["]/g;
/**
* A regular expression pattern to match string literal placeholders
* @property
*/
const STRING_PLACEHOLDER_PATT = /(?<![<\\])[<]([0-9]+)(?<![<\\])[>]/g;
/**
* A regular expression pattern to find the removed "+++" concat operator, so it fails with a clear message
* @property
*/
const CONCAT_PATT = /[+]{3}/;
const ERROR_CONCAT_REMOVED = '"+++" was removed: use "+", which concatenates when either operand is a string';
/**
* A regular expression pattern to match the function path and the opening parenthesis of a call
* @property
*/
const CALL_START_PATT = /^([A-Za-z0-9$.'"`\[\]_\<\>]+) ?\(/;
/**
* A regular expression pattern to test for a variable path
* @property
*/
const VAR_PATT = /^[A-z0-9._$\[\]"'`\<\>]+$/;
/**
* A regular expression pattern to replace indexer patterns
* @property
*/
const INDXR_PATT = /\[(.+?)\]/g;
/**
* The arithmetic operator levels, lowest precedence first. Operators of one level associate left to right, so the
* expression is split at the rightmost one, except "**", which associates right to left as in JavaScript
* @field
*/
const OPERATOR_LEVELS: { operators: string[], rightToLeft?: boolean }[] = [
    { operators: [">>>", ">>", "<<"] }
    , { operators: ["+", "-"] }
    , { operators: ["*", "/", "%"] }
    , { operators: ["**"], rightToLeft: true }
];
/**
* The arithmetic operators, longest first so "**" is never read as "*"
* @field
*/
const OPERATORS = OPERATOR_LEVELS
    .flatMap((level) => level.operators)
    .sort((a, b) => b.length - a.length);
/**
* The comparison operator levels, lowest precedence first: equality, then relational and type checks.
* A comparison operator has whitespace on both sides
* @field
*/
const COMPARISON_LEVELS: string[][] = [
    ["===", "!==", "==", "!="]
    , [">=", "<=", ">", "<", "!isin", "isin", "!is", "is"]
];
/**
* The comparison operators, longest first so "===" is never read as "=="
* @field
*/
const COMPARISONS = COMPARISON_LEVELS
    .flat()
    .sort((a, b) => b.length - a.length);
/**
* A regular expression pattern to match a string literal or group placeholder at the current position
* @property
*/
const PLACEHOLDER_AT_PATT = /"<[0-9]+>"|<g[0-9]+>/y;

const ERROR_INVALID_EXPRESSION = "[Invalid Expression] The expression does not fit any expression patterns.";
const ERROR_INVALID_OPERATOR = "[Invalid Operator] Unable to locate the operator";
const ERROR_NULLISH_MIXED = "[Invalid Nullish] \"??\" cannot be mixed with \"||\" or \"&&\" without parentheses: write (a ?? b) || c or a ?? (b || c)";
const ERROR_INVALID_OBJECT = "[Invalid Object] Object literal entries must be written as key: value";

export default function Parser(expressionStr: string) {
    const variables: string[] = [];
    //a container to hold the string literals
    const strings: string[] = [];
    //remove string literals so we don't match anything in their contents
    const strippedExpressionStr = expressionStr.replace(
        STRING_PATT,
        removeStrings.bind(
            null
            , strings
        )
    );
    return parse(
        variables,
        strings,
        strippedExpressionStr
    );
}

function removeStrings(strings: string[], ...values: string[]) {
    const value = values[1] ?? values[2] ?? values[3];
    const index = strings.length;
    strings.push(
        value
    );
    return `"<${index}>"`;
}

/**
 * Replaces each parenthesised group with a "<gN>" placeholder, so the operators inside it are never split at the
 * wrong level. The group text is kept in strings, after the string literals, and is parsed as a whole expression
 * where its placeholder is used. The argument list of a call and the arguments of a bind are not groups.
 * @param strings
 * @param expressionStr
 */
function hideGroups(strings: string[], expressionStr: string) {
    let result = "";
    let i = 0;
    while (i < expressionStr.length) {
        const char = expressionStr[i];
        //a regular expression literal may hold parentheses; division is written with spaces around the "/"
        if (char === "/" && !(/\s/.test(expressionStr[i - 1] ?? "") && /\s/.test(expressionStr[i + 1] ?? ""))) {
            REGEXP_LITERAL_PATT.lastIndex = i;
            const literal = REGEXP_LITERAL_PATT.exec(expressionStr);
            if (literal) {
                result += literal[0];
                i += literal[0].length;
                continue;
            }
        }
        if (char === "(" && !CALL_PAREN_PATT.test(expressionStr[i - 1] ?? "")) {
            const end = findGroupEnd(expressionStr, i);
            if (end !== -1 && !BIND_ARROW_PATT.test(expressionStr.substring(end + 1))) {
                strings.push(
                    expressionStr.substring(i + 1, end)
                );
                result += `<g${strings.length - 1}>`;
                i = end + 1;
                continue;
            }
        }
        result += char;
        i++;
    }
    return result;
}

function parse(
        variables: string[],
        strings: string[],
        strippedExpressionStr: string
): ExpressionTree {
    return {
        node: parseNode(
            variables,
            strings,
            hideGroups(
                strings,
                strippedExpressionStr
            )
        ),
        variables
    };
}

/**
 * Parses a whole expression, or an iterator's filter, where "||" and "&&" chains are allowed
 * @param variables
 * @param strings
 * @param expressionStr
 */
function parseNode(variables: string[], strings: string[], expressionStr: string): ExpressionNode {
    //an iterator owns any "||", "&&" or ternary in its filter, so it is matched before they are split
    const iterMatch = expressionStr.match(ITER_PATT);
    if (iterMatch) {
        return parseIterator(
            variables,
            strings,
            iterMatch
        );
    }
    //a ternary has the lowest precedence, so its test and branches may hold "||" and "&&" chains
    const ternary = findTernary(expressionStr);
    if (ternary) {
        return parseTernary(
            variables,
            strings,
            expressionStr,
            ternary
        );
    }
    //an object literal owns any "||" or "&&" in its values
    if (isObjectLiteral(expressionStr)) {
        return parseObject(
            variables,
            strings,
            expressionStr
        );
    }
    //"??" binds looser than comparisons, and like JavaScript it is not mixed with "||" or "&&" unparenthesised
    const nullish = findNullish(expressionStr);
    if (nullish !== null) {
        return parseNullish(
            variables,
            strings,
            expressionStr,
            nullish
        );
    }
    //first step is to split any "||" or "&&" outside a group
    const logicals = findLogicals(expressionStr);
    if (logicals.length > 0) {
        return splitLogical(
            variables,
            strings,
            expressionStr,
            logicals
        );
    }
    //otherwise just parse the expression
    return parseExpression(
        variables,
        strings,
        expressionStr
    );
}

/**
 * Finds each "||" and "&&" outside any group, call argument list, array, object or regular expression literal.
 * Strings are already placeholders
 * @param expressionStr
 */
function findLogicals(expressionStr: string): number[] {
    const found: number[] = [];
    let depth = 0;
    let i = 0;
    while (i < expressionStr.length) {
        const char = expressionStr[i];
        //a regular expression literal is an operand; division is written with spaces around the "/"
        if (char === "/" && !(/\s/.test(expressionStr[i - 1] ?? "") && /\s/.test(expressionStr[i + 1] ?? ""))) {
            REGEXP_LITERAL_PATT.lastIndex = i;
            const literal = REGEXP_LITERAL_PATT.exec(expressionStr);
            if (literal) {
                i += literal[0].length;
                continue;
            }
        }
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (depth === 0) {
            const pair = expressionStr.substring(i, i + 2);
            if (pair === "||" || pair === "&&") {
                found.push(i);
                i += 2;
                continue;
            }
        }
        i++;
    }
    return found;
}

/**
 * Splits a chain at the "||" and "&&" that findLogicals found and parses each section on its own
 * @param variables
 * @param strings
 * @param expressionStr
 * @param logicals
 */
function splitLogical(variables: string[], strings: string[], expressionStr: string, logicals: number[]) {
    const tree: ChainNode = {
        type: "chain",
        sections: []
    };
    let start = 0;
    for (const index of logicals) {
        tree.sections.push(
            parseExpression(
                variables,
                strings,
                expressionStr.substring(start, index).trim()
            )
        );
        const logical: LogicalNode = {
            type: "logical",
            value: expressionStr.substring(index, index + 2)
        };
        tree.sections.push(logical);
        start = index + 2;
    }
    tree.sections.push(
        parseExpression(
            variables,
            strings,
            expressionStr.substring(start).trim()
        )
    );
    return tree;
}

function parseExpression(variables: string[], strings: string[], expressionStr: string) {
    var match;
    //a ternary nested in an argument, array member or object value
    const ternary = findTernary(expressionStr);
    if (ternary) {
        return parseTernary(
            variables
            , strings
            , expressionStr
            , ternary
        );
    }
    //an object literal is parsed whole so its values are not split
    else if (isObjectLiteral(expressionStr)) {
        return parseObject(
            variables
            , strings
            , expressionStr
        );
    }
    //a "??" nested in an argument, array member or object value
    else if ((match = findNullish(expressionStr)) !== null) {
        return parseNullish(
            variables
            , strings
            , expressionStr
            , match
        );
    }
    //the removed concat operator; without this "a +++ b" would parse as "a + (+(+b))"
    else if (CONCAT_PATT.test(expressionStr)) {
        throw new Error(ERROR_CONCAT_REMOVED);
    }
    //see if this is an iterator
    else if (!!(match = expressionStr.match(ITER_PATT))) {
        return parseIterator(
            variables
            , strings
            , match
        );
    }
    //a "||" or "&&" chain nested in an argument, array member or object value
    else if ((match = findLogicals(expressionStr)).length > 0) {
        return splitLogical(
            variables
            , strings
            , expressionStr
            , match
        );
    }
    //maybe a comparison; arithmetic binds tighter, so its operands may hold operators
    else if (!!(match = findComparison(expressionStr))) {
        return parseConditional(
            variables
            , strings
            , expressionStr.substring(0, match.index).trim()
            , match.operator
            , expressionStr.substring(match.index + match.operator.length).trim()
        );
    }
    //perhaps a regexp match
    else if (!!(match = expressionStr.match(MATCH_PATT))) {
        return parseRegExpMatch(
            variables
            , strings
            , match[1]
            , match[2]
            , match[3]
        );
    }
    //maybe a not pattern; "!" binds tighter than any operator, so it only owns an operand
    else if (!!(match = expressionStr.match(NOT_PATT)) && !hasTopLevelOperator(match[2])) {
        return parseNot(
            variables
            , strings
            , match[1]
            , match[2]
        );
    }
    //a negated operand; like "!" it binds tighter than any operator, and a number literal keeps its own sign
    else if (!LITERAL_PATT.test(expressionStr.trim()) && !!(match = expressionStr.trim().match(NEGATE_PATT)) && !hasTopLevelOperator(match[1])) {
        return parseNegate(
            variables
            , strings
            , match[1]
        );
    }
    //otherwise its a value expression
    else {
        return parseValueExpression(
            variables
            , strings
            , expressionStr
        );
    }
}

/**
 * True when the expression has an arithmetic operator outside any group, so a leading "!" is not the whole of it.
 * A literal and a regexp match are operands, even though they may hold "-" or "/"
 * @param expressionStr
 */
function hasTopLevelOperator(expressionStr: string) {
    const trimmed = expressionStr.trim();
    if (LITERAL_PATT.test(trimmed) || MATCH_PATT.test(trimmed)) {
        return false;
    }
    return findOperator(trimmed) !== null;
}

function parseConditional(variables: string[], strings: string[], sideA: string, operator: string, sideB: string) {
    let typeMatch;
    const treeNode: ConditionalNode = {
        type: "conditional",
        sideA: parseExpression(
            variables,
            strings,
            sideA
        ),
        operator
    };

    if ((typeMatch = sideB.match(TYPE_PATT))) {
        treeNode.sideB = {
            type: "type",
            value: typeMatch[1]
        } as TypeNode;
    }
    else {
        treeNode.sideB = parseExpression(
            variables,
            strings,
            sideB
        );
    }

    return treeNode;
}

function parseIterator(variables: string[], strings: string[], match: RegExpMatchArray) {
    var treeNode: IteratorNode = {
        "type": "iterator",
        lookup: {
            "key": match[1]
        },
        operator: match[4],
        collection: parseExpression(
            variables
            , strings
            , match[5]
        )
    };
    if (!!match[2]) {
        treeNode.lookup.index = match[2];
    }
    if (!!match[3]) {
        treeNode.lookup.value = match[3];
    }
    if (!!match[6]) {
        treeNode.sort = {
            by: match[6],
            direction: (match[7] || "asc") as SortDirection
        }
    }
    if (!!match[8]) {
        treeNode.filter = parseNode(
            variables
            , strings
            , match[8]
        );
    }
    if (!!match[9]) {
        treeNode.step = /[0-9]+([.][0-9]+)?/.test(match[9])
            ? parseInt(
        match[9]
): 1;
    }

    return treeNode;
}

function parseValueExpression(variables: string[], strings: string[], expressionStr: string): ExpressionNode {




    let match: RegExpMatchArray | null;
    //remove any leading or trailing whitespace
    expressionStr = expressionStr.trim();
    //a parenthesised group is parsed as a whole expression
    if (!!(match = expressionStr.match(GROUP_PLACEHOLDER_PATT))) {
        return parse(
            variables
            , strings
            , strings[parseInt(match[1])]
        ).node;
    }
    //see if this is a literal
    if (LITERAL_PATT.test(expressionStr)) {
        return {
            "type": "literal"
            , "value": literalValue(strings, expressionStr)
        } as LiteralNode;
    }
    //not a literal, should be a data value
    else {
        //see if this is a step into a call's result: "at($.prices, $.code).amount"
        const member = matchMemberOfCall(strings, expressionStr);
        if (member) {
            return {
                type: "member",
                object: parseValueExpression(variables, strings, member.call),
                path: member.path
            } as MemberNode;
        }
        //see if this is a function
        if (!!(match = matchCall(expressionStr))) {
            return parsefunc(
                variables
                , strings
                , match
            );
        }
        //or an array literal
        else if (isArrayLiteral(expressionStr) && !!(match = expressionStr.match(ARRAY_PATT))) {
            return parseArray(
                variables
                , strings
                , match[1]
            );
        }
        //or a bind operation
        else if (!!(match = expressionStr.match(BIND_FUNC_PATT))) {
            return parseBindFunc(
                variables
                , strings
                , match
            );
        }
        //or an object literal
        else if (isObjectLiteral(expressionStr)) {
            return parseObject(
                variables
                , strings
                , expressionStr
            );
        }
        //or regular expressions
        else if (!!(match = expressionStr.match(REGEXP_PATT))) {
            return parseRegExp(
                variables
                , match[1]
                , match[2]
            );
        }
        //see if this has any operators in it
        else if (findOperator(expressionStr)) {
            return parseOperator(
                variables
                , strings
                , expressionStr
            );
        }
        //or a variable path
        else if (!!expressionStr.match(VAR_PATT)) {
            const variable = expressionStr.replace(
                STRING_PLACEHOLDER_PATT,
                (_, stringIndex) => {
                    const index = parseInt(stringIndex);
                    return strings[index];
                }
            );
            addVariables(
                variables
                , variable
            );
            const node = {
                "type": "variable"
                , "path": variable
            } as VariableNode;

            return node;
        }
        else {
            throw new Error(
                `${ERROR_INVALID_EXPRESSION} ("${expressionStr}")`
            );
        }
    }
}

/**
 * Matches a call whose argument list closes at the end of the expression, so an argument may itself be a call:
 * "coalesce(max($.a, 'b'), 0)". Returns the call, the function path and the argument text, like a match
 * @param expressionStr
 */
function matchCall(expressionStr: string): RegExpMatchArray | null {
    const start = expressionStr.match(CALL_START_PATT);
    if (!start) {
        return null;
    }
    const open = start[0].length - 1;
    if (findGroupEnd(expressionStr, open) !== expressionStr.length - 1) {
        return null;
    }
    const args = expressionStr.substring(open + 1, expressionStr.length - 1);
    return [expressionStr, start[1], args.trim() === "" ? undefined : args] as unknown as RegExpMatchArray;
}

/**
 * A pattern for the steps after a call's argument list: ".name", "[0]" or a quoted key ("[\"<n>\"]")
 * @property
 */
const MEMBER_STEPS_PATT = /^(?:\.[A-Za-z_$][A-Za-z0-9_$]*|\[[0-9]+\]|\["<[0-9]+>"\])+$/;

/**
 * Matches a call followed by member steps ("at($.a, 'b').cost[0]"): the call's text and the steps as a path, with
 * quoted keys put back. Returns undefined for anything else
 * @param strings
 * @param expressionStr
 */
function matchMemberOfCall(strings: string[], expressionStr: string): { call: string, path: string } | undefined {
    const start = expressionStr.match(CALL_START_PATT);
    if (!start) {
        return undefined;
    }
    const end = findGroupEnd(expressionStr, start[0].length - 1);
    if (end === -1 || end === expressionStr.length - 1) {
        return undefined;
    }
    const steps = expressionStr.substring(end + 1);
    if (!MEMBER_STEPS_PATT.test(steps)) {
        return undefined;
    }
    const path = steps.replace(/\["<([0-9]+)>"\]/g, (_, index) => `.${strings[parseInt(index)]}`);
    return { call: expressionStr.substring(0, end + 1), path };
}

function parsefunc(variables: string[], strings: string[], match: RegExpMatchArray) {
    var treeNode: FuncNode = {
        type: "execution",
        path: replaceStringPlaceholders(strings, match[1]),
        arguments: []
    }
    , args = extractArguments(
        match[2]
    );
    //add the function name/path to the variables
    addVariables(
        variables
        , match[1]
    );

    args.forEach(
        function parseEachArg(arg) {
            var expr = parseExpression(
                variables
                , strings
                , arg
            );
            treeNode.arguments.push(
                expr
            );
        }
    );

    return treeNode;
}

function parseBindFunc(variables: string[], strings: string[], match: RegExpMatchArray) {
    const treeNode: FuncNode = {
        type: "bind",
        path: replaceStringPlaceholders(strings, match[2]),
        arguments: []
    };
    const args = extractArguments(
        match[1]
    );

    addVariables(
        variables
        , treeNode.path
    );
    //parse the arguments
    args.forEach(
        function parseEachArg(arg) {
            var expr = parseExpression(
                variables
                , strings
                , arg
            );
            treeNode.arguments.push(
                expr
            );
        }
    );

    return treeNode;
}

function extractArguments(expression: string) {
    if (!expression) {
        return [];
    }
    //split on the commas outside any group, so nested calls, arrays and objects stay whole
    return splitTopLevel(expression, ",")
        .map((arg) => arg.trim());
}

function parseArray(variables: string[], strings: string[], value: string) {
    //an empty array literal ("[]" or "[ ]") has no members
    const arrayMemebers = value.trim() === "" ? [] : splitTopLevel(value, ",");
    const treeNode: ArrayNode = {
        type: "array",
        members: []
    };

    //loop through the members, parsing each one
    arrayMemebers.forEach(
        function forEachMember(memberStr) {
            var expr = parseExpression(
                variables
                , strings
                , memberStr
            );
            treeNode.members.push(
                expr
            );
        }
    )

    return treeNode;

}

function parseObject(variables: string[], strings: string[], objectStr: string) {
    const body = objectStr.trim().slice(1, -1);
    const treeNode: ObjectNode = {
        type: "object",
        properties: {}
    };
    //an empty object has no entries
    if (body.trim() === "") {
        return treeNode;
    }
    //process the object entries, each value is an expression
    splitTopLevel(body, ",")
        .forEach(
            function forEachEntry(entryStr, index, entries) {
                //allow a trailing comma
                if (entryStr.trim() === "" && index === entries.length - 1) {
                    return;
                }
                const [keyStr, ...valueParts] = splitTopLevel(entryStr, ":");
                if (valueParts.length === 0) {
                    throw new Error(
                        `${ERROR_INVALID_OBJECT} ("${entryStr.trim()}")`
                    );
                }
                const propName = parseObjectKey(strings, keyStr.trim());
                const expr = parse(
                    variables
                    , strings
                    , valueParts.join(":").trim()
                );
                treeNode.properties[propName] = expr.node;
            }
        );

    return treeNode;
}

function parseObjectKey(strings: string[], keyStr: string) {
    let match: RegExpMatchArray | null;
    if (!!(match = keyStr.match(OBJ_STRING_KEY_PATT))) {
        return strings[parseInt(match[1])];
    }
    if (OBJ_KEY_PATT.test(keyStr)) {
        return keyStr;
    }
    throw new Error(
        `${ERROR_INVALID_OBJECT} ("${keyStr}")`
    );
}

/**
 * True when the "?" or ":" at index stands alone with whitespace on both sides, so "/colou?r/", "{a: 1}" and "??"
 * are never taken for a ternary
 * @param expressionStr
 * @param index
 */
function isSpacedTernaryToken(expressionStr: string, index: number) {
    const before = expressionStr[index - 1];
    const after = expressionStr[index + 1];
    return before !== undefined
        && after !== undefined
        && /\s/.test(before)
        && /\s/.test(after);
}

/**
 * Finds the top-level "?" and its matching ":" of a ternary, outside any group. Strings are already placeholders.
 * The first "?" is the outermost (the test can't contain an unbracketed ternary), and nested ternaries in the
 * consequent are skipped by counting, so "a ? b ? c : d : e" pairs the first "?" with the last ":", while
 * "a ? b : c ? d : e" nests in the alternate (right-associative)
 * @param expressionStr
 */
function findTernary(expressionStr: string) {
    let depth = 0;
    let question = -1;
    let pending = 0;
    for (let i = 0; i < expressionStr.length; i++) {
        const char = expressionStr[i];
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (depth !== 0 || !isSpacedTernaryToken(expressionStr, i)) {
            continue;
        }
        else if (char === "?") {
            if (question === -1) {
                question = i;
            }
            else {
                pending++;
            }
        }
        else if (char === ":" && question !== -1) {
            if (pending === 0) {
                return { question, colon: i };
            }
            pending--;
        }
    }
    return null;
}

function parseTernary(variables: string[], strings: string[], expressionStr: string, ternary: { question: number, colon: number }) {
    //each part is parsed like a whole expression, so a "||" or "&&" chain in it stays intact
    const parsePart = (partStr: string) => parse(
        variables
        , strings
        , partStr.trim()
    ).node;
    const treeNode: TernaryNode = {
        type: "ternary",
        test: parsePart(expressionStr.substring(0, ternary.question)),
        consequent: parsePart(expressionStr.substring(ternary.question + 1, ternary.colon)),
        alternate: parsePart(expressionStr.substring(ternary.colon + 1))
    };
    return treeNode;
}

/**
 * Finds the first "??" outside any group or regular expression literal, written with whitespace on both sides.
 * Strings are already placeholders. Throws when a "||" or "&&" stands at the same level, as JavaScript does
 * @param expressionStr
 */
function findNullish(expressionStr: string): number | null {
    let depth = 0;
    let nullish: number | null = null;
    let logical = false;
    let i = 0;
    while (i < expressionStr.length) {
        const char = expressionStr[i];
        //a regular expression literal is an operand; division is written with spaces around the "/"
        if (char === "/" && !(/\s/.test(expressionStr[i - 1] ?? "") && /\s/.test(expressionStr[i + 1] ?? ""))) {
            REGEXP_LITERAL_PATT.lastIndex = i;
            const literal = REGEXP_LITERAL_PATT.exec(expressionStr);
            if (literal) {
                i += literal[0].length;
                continue;
            }
        }
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (depth === 0) {
            const pair = expressionStr.substring(i, i + 2);
            if (pair === "??"
                && /\s/.test(expressionStr[i - 1] ?? "")
                && /\s/.test(expressionStr[i + 2] ?? "")) {
                nullish ??= i;
                i += 2;
                continue;
            }
            if (pair === "||" || pair === "&&") {
                logical = true;
                i += 2;
                continue;
            }
        }
        i++;
    }
    if (nullish !== null && logical) {
        throw new Error(ERROR_NULLISH_MIXED);
    }
    return nullish;
}

/**
 * Parses "left ?? right" at the first "??", so "a ?? b ?? c" is "a ?? (b ?? c)": the same value, since each side
 * is taken only when everything before it is null or undefined
 * @param variables
 * @param strings
 * @param expressionStr
 * @param index
 */
function parseNullish(variables: string[], strings: string[], expressionStr: string, index: number) {
    const parsePart = (partStr: string) => parse(
        variables
        , strings
        , partStr.trim()
    ).node;
    const treeNode: NullishNode = {
        type: "nullish",
        left: parsePart(expressionStr.substring(0, index)),
        right: parsePart(expressionStr.substring(index + 2))
    };
    return treeNode;
}

/** True when the expression is one array literal: its opening bracket closes at its end, so "[1] + [2]" is not one */
function isArrayLiteral(expressionStr: string) {
    return expressionStr.startsWith("[")
        && findGroupEnd(expressionStr, 0) === expressionStr.length - 1;
}

function isObjectLiteral(expressionStr: string) {
    const trimmed = expressionStr.trim();
    return trimmed.startsWith("{")
        && findGroupEnd(trimmed, 0) === trimmed.length - 1;
}

function findGroupEnd(expressionStr: string, openIndex: number) {
    //track the open groups so nested braces and brackets are skipped
    const closers: string[] = [];
    for (let i = openIndex; i < expressionStr.length; i++) {
        const char = expressionStr[i];
        if (GROUP_PAIRS[char]) {
            closers.push(GROUP_PAIRS[char]);
        }
        else if (char === closers[closers.length - 1]) {
            closers.pop();
            if (closers.length === 0) {
                return i;
            }
        }
    }
    return -1;
}

function splitTopLevel(expressionStr: string, separator: string) {
    //split on the separator only where it is outside of any group
    const parts: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < expressionStr.length; i++) {
        const char = expressionStr[i];
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (char === separator && depth === 0) {
            parts.push(expressionStr.substring(start, i));
            start = i + 1;
        }
    }
    parts.push(expressionStr.substring(start));
    return parts;
}

function parseRegExpMatch(variables: string[], strings: string[], lookup: string, pattern: string, flags: string) {
    var treeNode: RegExpMatchNode = {
        "type": "match"
        , "value": parseValueExpression(
            variables
            , strings
            , lookup
        )
        , "regexp": parseRegExp(
            variables
            , pattern
            , flags
        )
    };

    return treeNode;
}

function parseRegExp(variables: string[], regExpStr: string, flags: string) {
    var treeNode: RegExpNode = {
        type: "regex",
        pattern: new RegExp(regExpStr, flags)
    };

    return treeNode;
}

function parseNot(variables: string[], strings: string[], not: string, expressionStr: string) {
    var treeNode: NotNode = {
        type: "not",
        not: not,
        expression: parseExpression(
            variables
            , strings
            , expressionStr
        )
    };

    return treeNode;
}

function parseNegate(variables: string[], strings: string[], expressionStr: string) {
    const treeNode: NegateNode = {
        type: "negate",
        expression: parseExpression(
            variables
            , strings
            , expressionStr
        )
    };

    return treeNode;
}

/**
 * Finds the binary arithmetic operator to split the expression at: one of the lowest precedence level outside any
 * group, the rightmost for a left-to-right level, so "a - b + c" is "(a - b) + c". A "+" or "-" where an operand is
 * expected is a sign, not an operator
 * @param expressionStr
 */
function findOperator(expressionStr: string) {
    const found: { index: number, operator: string }[] = [];
    let depth = 0;
    let expectOperand = true;
    let i = 0;
    while (i < expressionStr.length) {
        const char = expressionStr[i];
        PLACEHOLDER_AT_PATT.lastIndex = i;
        const placeholder = PLACEHOLDER_AT_PATT.exec(expressionStr);
        const operator = depth === 0
            ? OPERATORS.find((op) => expressionStr.startsWith(op, i))
            : undefined;
        if (placeholder) {
            expectOperand = false;
            i += placeholder[0].length;
            continue;
        }
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (operator) {
            if (!expectOperand) {
                found.push({ index: i, operator });
                expectOperand = true;
            }
            i += operator.length;
            continue;
        }
        if (!/\s/.test(char)) {
            expectOperand = false;
        }
        i++;
    }
    for (const level of OPERATOR_LEVELS) {
        const candidates = found.filter((entry) => level.operators.includes(entry.operator));
        if (candidates.length !== 0) {
            return level.rightToLeft
                ? candidates[0]
                : candidates[candidates.length - 1];
        }
    }
    return null;
}

/**
 * Finds the comparison operator to split the expression at: one of the lowest precedence level outside any group or
 * regular expression literal, the rightmost, so "a == b == c" is "(a == b) == c"
 * @param expressionStr
 */
function findComparison(expressionStr: string) {
    const found: { index: number, operator: string }[] = [];
    let depth = 0;
    let i = 0;
    while (i < expressionStr.length) {
        const char = expressionStr[i];
        //a regular expression literal is an operand; division is written with spaces around the "/"
        if (char === "/" && !(/\s/.test(expressionStr[i - 1] ?? "") && /\s/.test(expressionStr[i + 1] ?? ""))) {
            REGEXP_LITERAL_PATT.lastIndex = i;
            const literal = REGEXP_LITERAL_PATT.exec(expressionStr);
            if (literal) {
                i += literal[0].length;
                continue;
            }
        }
        if (GROUP_PAIRS[char]) {
            depth++;
        }
        else if (char === "}" || char === "]" || char === ")") {
            depth--;
        }
        else if (depth === 0 && /\s/.test(expressionStr[i - 1] ?? "")) {
            const operator = COMPARISONS.find(
                (op) => expressionStr.substring(i, i + op.length).toLowerCase() === op
                    && /\s/.test(expressionStr[i + op.length] ?? "")
            );
            if (operator) {
                found.push({ index: i, operator: expressionStr.substring(i, i + operator.length) });
                i += operator.length;
                continue;
            }
        }
        i++;
    }
    for (const level of COMPARISON_LEVELS) {
        const candidates = found.filter((entry) => level.includes(entry.operator.toLowerCase()));
        if (candidates.length !== 0) {
            return candidates[candidates.length - 1];
        }
    }
    return null;
}

function parseOperator(variables: string[], strings: string[], expressionStr: string) {
    const found = findOperator(expressionStr);
    if (!found)
        throw new Error(`${ERROR_INVALID_OPERATOR}`);

    const { index: opIndex, operator } = found;

    //create the tree node
    const treeNode: OperatorNode = {
        type: "operator",
        operator,
        //split the expression at the operator that is evaluated last
        expressions: [
                expressionStr
                    .substring(0, opIndex)
                    .trim(),
                expressionStr
                    .substring(opIndex + operator.length)
                    .trim()
            ].map(
                parseExpression.bind(
                    null
                    , variables
                    , strings
                )
            )
    };

    return treeNode;
}

function addVariables(variables: string[], variableStr: string) {
    //if there are brackets see if the contents are a varaible
    const mainVar = variableStr.replace(
        INDXR_PATT, 
        replaceIndexer.bind(
            null
            , variables
        )
    );
    
    //if the result of updating indexers makes a different string, use that
    if (mainVar !== variableStr) {
        variables.push(mainVar);
        //add a variable for each $every segment
        mainVar.split(".")
            .forEach(
                function forEachPart(part, index, parts) {
                    if (part === "$every") {
                        //add the variable with the every
                        addVariable(
                            variables
                            , parts
                                .slice(0, index + 1)
                                .join(".")
                        );
                        //add the variable without the $every
                        addVariable(
                            variables
                            , parts
                                .slice(0, index)
                                .join(".")
                        );
                    }
                }
            );
    }
    else {
        addVariable(
            variables
            , mainVar
        );
    }
}

function replaceIndexer(variables: string[], match: string, indexer: string) {
    if (`${indexer}`.match(LITERAL_PATT)) {
        indexer = indexer.replace(/[""]/g, "");
        return `.${indexer}`;
    }
    addVariables(
        variables
        , indexer
    );
    return ".$every";
}

function addVariable(variables: string[], value: any) {
    if (variables.indexOf(value) === -1) {
        variables.push(
            value
        );
    }
}

/** The escapes of a string literal that stand for one character */
const SIMPLE_ESCAPES: Record<string, string> = { "n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0" };
/** A backslash escape in a string literal: a code point, a UTF-16 unit, a byte, a line continuation or one character */
const ESCAPE_PATT = /\\(?:u\{([0-9a-fA-F]{1,6})\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|(\r\n|[\n\r\u2028\u2029])|([\s\S]))/g;
/** The words of a literal that are values */
const LITERAL_WORDS: Record<string, unknown> = { "true": true, "false": false, "null": null, "undefined": undefined, "Infinity": Infinity };

/** The text of a string literal with its escapes read as JavaScript reads them; a template's "${…}" stays plain text */
function unescapeString(text: string) {
    return text.replace(
        ESCAPE_PATT,
        (_, codePoint?: string, unit?: string, byte?: string, lineEnd?: string, char?: string) => {
            if (codePoint !== undefined) {
                const value = parseInt(codePoint, 16);
                if (value > 0x10ffff) {
                    throw new Error(`${ERROR_INVALID_EXPRESSION} (a code point escape over 10FFFF)`);
                }
                return String.fromCodePoint(value);
            }
            if (unit !== undefined || byte !== undefined) {
                return String.fromCharCode(parseInt((unit ?? byte) as string, 16));
            }
            if (lineEnd !== undefined) {
                return "";
            }
            return SIMPLE_ESCAPES[char as string] ?? (char as string);
        }
    );
}

/**
 * The value of a literal that LITERAL_PATT matched, read without evaluating code: a string (its placeholder, or
 * quoted), a number (decimal, 0b, 0o, 0x, an exponent or Infinity, with a leading "-"), true, false, null or undefined
 */
function literalValue(strings: string[], literal: string): unknown {
    const placeholder = /^"<([0-9]+)>"$/.exec(literal);
    if (placeholder) {
        return unescapeString(strings[parseInt(placeholder[1])]);
    }
    const quoted = /^(['"`])([\s\S]*)\1$/.exec(literal);
    if (quoted) {
        return unescapeString(quoted[2]);
    }
    if (Object.hasOwn(LITERAL_WORDS, literal)) {
        return LITERAL_WORDS[literal];
    }
    const negative = literal.startsWith("-");
    const digits = negative ? literal.slice(1) : literal;
    const value = Number(digits);
    if (Number.isNaN(value)) {
        throw new Error(`${ERROR_INVALID_EXPRESSION} ("${literal}")`);
    }
    return negative ? -value : value;
}

function replaceStringPlaceholders(strings: string[], expressionStr: string) {
    return expressionStr.replace(
        STRING_PLACEHOLDER_PATT,
        (_, stringIndex) => {
            const index = parseInt(stringIndex);
            return strings[index];
        }
    );
}