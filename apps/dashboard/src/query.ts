export type QueryNode =
    | { type: 'term'; value: string }
    | { type: 'not'; value: QueryNode }
    | { type: 'and' | 'or'; left: QueryNode; right: QueryNode };

export type QuerySuggestion = {
    value: string;
    label: string;
    kind?: 'field' | 'value' | 'operator' | 'recent';
};

export const queryOperatorSuggestions: QuerySuggestion[] = [
    { value: 'and', label: 'both conditions', kind: 'operator' },
    { value: 'or', label: 'either condition', kind: 'operator' },
    { value: '(', label: 'start group', kind: 'operator' },
    { value: ')', label: 'end group', kind: 'operator' },
    { value: '!', label: 'not', kind: 'operator' },
];

export function matchesQueryExpression(query: string, matchesTerm: (term: string) => boolean) {
    const tokens = query.match(/\(|\)|!|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s()!]+/g) ?? [];
    let index = 0;

    const parsePrimary = (): QueryNode | null => {
        const token = tokens[index];
        if (!token) return null;
        if (token === '!') {
            index++;
            const value = parsePrimary();
            return value ? { type: 'not', value } : null;
        }
        if (token === '(') {
            index++;
            const value = parseOr();
            if (tokens[index] === ')') index++;
            return value;
        }
        if (token === ')' || isOperator(token)) return null;
        index++;
        return { type: 'term', value: unquote(token) };
    };

    const parseAnd = (): QueryNode | null => {
        let value: QueryNode | null = null;
        while (index < tokens.length && tokens[index] !== ')' && !isOr(tokens[index])) {
            if (isAnd(tokens[index])) {
                index++;
                continue;
            }
            const previousIndex = index;
            const next = parsePrimary();
            if (next) value = value ? { type: 'and', left: value, right: next } : next;
            if (index === previousIndex) index++;
        }
        return value;
    };

    const parseOr = (): QueryNode | null => {
        let value = parseAnd();
        while (isOr(tokens[index])) {
            index++;
            const next = parseAnd();
            if (next) value = value ? { type: 'or', left: value, right: next } : next;
        }
        return value;
    };

    const expression = parseOr();
    return !expression || evaluate(expression, matchesTerm);
}

export function getActiveQueryToken(query: string) {
    if (/\s$/.test(query)) return '';
    const tokens = query.match(/\(|\)|!|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s()!]+/g) ?? [];
    const token = tokens.at(-1) ?? '';
    return token === ')' || isOperator(token) ? '' : unquote(token);
}

export function applyQuerySuggestion(query: string, suggestion: string) {
    const trimmed = query.trimEnd();
    if (!trimmed) return suggestion;

    const tokens = trimmed.match(/\(|\)|!|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s()!]+/g) ?? [];
    const last = tokens.at(-1) ?? '';
    const lastStart = trimmed.lastIndexOf(last);
    const prefix = trimmed.slice(0, lastStart);
    if (isOperator(suggestion)) {
        if (last === '(' || last === '!') return `${trimmed}${suggestion}`;
        if (isOperator(last)) return `${prefix}${suggestion}`;
        return `${trimmed} ${suggestion}`;
    }
    if (query.length > trimmed.length) {
        if (last === '(' || last === '!') return `${trimmed}${suggestion}`;
        return `${trimmed}${isOperator(last) ? ' ' : ' and '}${suggestion}`;
    }
    if (last === '(' || last === '!') return `${trimmed}${suggestion}`;
    if (isOperator(last) || last === ')') return `${trimmed} ${suggestion}`;

    return `${prefix}${suggestion}`;
}

function evaluate(node: QueryNode, matchesTerm: (term: string) => boolean): boolean {
    switch (node.type) {
        case 'term': return matchesTerm(node.value);
        case 'not': return !evaluate(node.value, matchesTerm);
        case 'and': return evaluate(node.left, matchesTerm) && evaluate(node.right, matchesTerm);
        case 'or': return evaluate(node.left, matchesTerm) || evaluate(node.right, matchesTerm);
    }
}

function isAnd(token?: string) {
    return token?.toLowerCase() === 'and';
}

function isOr(token?: string) {
    return token?.toLowerCase() === 'or' || token?.toLowerCase() === 'ord';
}

function isOperator(token?: string) {
    return isAnd(token) || isOr(token) || token === '(' || token === ')' || token === '!';
}

function unquote(token: string) {
    if ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"))) {
        return token.slice(1, -1).replace(/\\([\\"'])/g, '$1');
    }
    return token;
}
/** Splits a `field:prefix` token. Returns null when the token has no `:`. The field is lowercased. */
export function parseFieldToken(token: string): { field: string; prefix: string } | null {
    const separator = token.indexOf(':');
    if (separator < 0) return null;
    return { field: token.slice(0, separator).toLowerCase(), prefix: token.slice(separator + 1) };
}

/** Quotes a suggested value when it would otherwise split the expression. */
export function quoteQueryValue(value: string): string {
    return /[\s()!"']/.test(value) ? `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : value;
}
