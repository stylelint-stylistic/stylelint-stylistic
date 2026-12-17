import type { FunctionNode } from "postcss-value-parser"

import type { CommentSpan } from "../findCommentSpans/index.ts"

/**
 * Asks whether an inline comment the syntax closes stands inside a call's parentheses, which ends a line to the language wherever PostCSS counts none.
 * @param node - The call.
 * @param comments - The value's comment spans, both kinds.
 * @returns True where such a comment lies between the parentheses.
 */
export function closesAnInlineComment (node: FunctionNode, comments: CommentSpan[]): boolean {
	return comments.some(({ start, end, isInline }) => isInline && start > node.sourceIndex && end < node.sourceEndIndex - 1)
}
