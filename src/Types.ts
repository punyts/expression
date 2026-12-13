
export type ParsedNodeType = "array" | "bind" | "conditional" | "execution" | "iterator" | "literal" | "logical" | "match" | "negate" | "not" | "object" | "operator" | "regex" | "type" | "variable" | "chain" | "ternary" | "member" | "nullish";

export interface ParsedNode {
    type: ParsedNodeType;
}

export interface OperatorNode extends ParsedNode {
    operator: string;
    expressions: ExpressionNode[];
}

export interface NotNode extends ParsedNode {
    not: string;
    expression: ExpressionNode;
}

/** "-" before an operand: the operand's value negated, as JavaScript's unary minus does */
export interface NegateNode extends ParsedNode {
    expression: ExpressionNode;
}

export interface RegExpNode extends ParsedNode {
    pattern: RegExp;
}

export interface RegExpMatchNode extends ParsedNode {
    value: any;
    regexp: RegExpNode
}

export interface LiteralNode extends ParsedNode {
    value: any;
}

export interface VariableNode extends ParsedNode {
    path: string;
}

export interface ArrayNode extends ParsedNode {
    members: ExpressionNode[];
}

export interface FuncNode extends ParsedNode {
    path: string;
    arguments: ExpressionNode[];
}

export type SortDirection = "asc" | "desc";

export interface SortType {
    by: string;
    direction: SortDirection;
}

export interface IteratorLookup {
    key: string;
    index?: string;
    value?: string;
}

export interface IteratorNode extends ParsedNode {
    lookup: IteratorLookup;
    operator: string;
    collection: ExpressionNode;
    filter?: ExpressionNode;
    sort?: SortType;
    step?: number;
}

export interface ConditionalNode extends ParsedNode {
    sideA: ExpressionNode;
    operator: string;
    sideB?: ExpressionNode;
}

export interface TypeNode extends ParsedNode {
    value: string;
}

export interface ObjectNode extends ParsedNode {
    properties: Record<string, ExpressionNode>;
}

export interface TernaryNode extends ParsedNode {
    test: ExpressionNode;
    consequent: ExpressionNode;
    alternate: ExpressionNode;
}

export interface ChainNode extends ParsedNode {
    sections: ExpressionNode[];
}

export interface LogicalNode extends ParsedNode {
    value: any;
}

/** `left ?? right`: left unless it is null or undefined, then right, which is evaluated only then */
export interface NullishNode extends ParsedNode {
    left: ExpressionNode;
    right: ExpressionNode;
}

/** A step into the value of a call: `at($.a, 'b').cost` reads `cost` of what `at` returns */
export interface MemberNode extends ParsedNode {
    object: ExpressionNode;
    path: string;
}

export type ExpressionNode = NullishNode | MemberNode | TernaryNode | ObjectNode | ChainNode | TypeNode | ConditionalNode | IteratorNode | FuncNode | ArrayNode | VariableNode | LiteralNode | RegExpMatchNode | RegExpNode | NotNode | NegateNode | OperatorNode;

export interface ExpressionTree {
    node: ExpressionNode;
    variables: string[];
}

export interface ExecuteOptions {
    quiet: boolean;
    /**
     * Turns a callee's value into the function to call when that value is not a function, such as a pointer to code
     * the host loads. It gets the value at the callee's path and the path as written; undefined means no function there
     */
    callable?: (value: unknown, path: string) => Function | undefined;
}

export interface CompiledExpression {
    original: string;
    variables: string[];
    execute: (context: Object, options?: ExecuteOptions) => any;
}