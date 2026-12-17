import type { AtRule, Declaration, Rule } from "postcss"

import { TRAILING_CSS_WHITESPACE } from "../../regexps.ts"
import { findInlineCommentSpans } from "../../utils/findInlineCommentSpans/index.ts"
import { isCustomProperty } from "../../utils/isCustomProperty/index.ts"
import { rewriteInlineComments } from "../../utils/rewriteInlineComments/index.ts"
import { isDeclaration, isRule, type SyntaxRaw } from "../../utils/typeGuards/index.ts"

/**
 * Returns the raw a syntax keeps beside a node's text: `raws.value`, `raws.selector` or `raws.params`.
 * @param node - The declaration, rule or at-rule.
 * @returns The raw, where the parser filled one.
 */
export function rawsOf (node: AtRule | Declaration | Rule): SyntaxRaw | undefined {
	if (isDeclaration(node)) return node.raws.value

	return isRule(node) ? node.raws.selector : node.raws.params
}

/**
 * Returns the node's own text, comments dropped.
 * @param node - The declaration, rule or at-rule.
 * @returns That text.
 */
function plainText (node: AtRule | Declaration | Rule): string {
	if (isDeclaration(node)) return node.value

	return isRule(node) ? node.selector : node.params
}

/**
 * Returns a node's text as the file spells it.
 *
 * PostCSS keeps the text with its comments in a raw beside the comment-less copy on the node, and the custom syntaxes print from a copy of their own with the `//` comments in place: `postcss-scss` keeps it in `scss`, `postcss-less` in `less`, the raw holding block comments there instead. Warnings are counted in the printed copy and a fix can reach no other, so that copy is read first, then the raw, both only while the raw's `value` is the node's own text, as the stringifiers print them; otherwise the node's own text.
 * @param node - The declaration, rule or at-rule.
 * @returns The text as spelled.
 */
export function printedText (node: AtRule | Declaration | Rule): string {
	let syntaxRaw = rawsOf(node)
	let plain = plainText(node)

	if (!syntaxRaw || syntaxRaw.value !== plain) return plain

	return syntaxRaw.less ?? syntaxRaw.scss ?? syntaxRaw.raw
}

/** The reading of the syntax that keeps a `scss` copy beside the raw, which is `postcss-scss` reading Sass: its tokenizer closes a `//` comment on a form feed as well. */
const SCSS_COPY_READING = { spells: true, tokenizes: true, endsOnFormFeed: true }

/** The reading of the syntax that keeps a `less` copy beside the raw, which is `postcss-less` reading Less: a form feed is the comment's text. */
const LESS_COPY_READING = { spells: true, tokenizes: true, endsOnFormFeed: false }

/**
 * Writes a node's text into the copy the syntax prints, keeping its other copies in step.
 *
 * Under `postcss-scss` the `scss` copy takes the fix and the raw is rebuilt with its `//` comments rewritten, so a later rule still reads two copies of one text; under `postcss-less` the `less` copy does and the raw is rebuilt the same way. Writing the node's own property would have PostCSS drop both raws. The rewriting is the parser's own — the comments are cut where the syntax cuts them, so the pair comes back the shape it would have parsed as, and a later reader of it is not handed a comment the file does not spell.
 * @param node - The declaration, rule or at-rule.
 * @param text - The text to write.
 */
export function writePrintedText (node: AtRule | Declaration | Rule, text: string): void {
	let syntaxRaw = rawsOf(node)

	if (syntaxRaw) {
		if (typeof syntaxRaw.scss === `string`) {
			syntaxRaw.scss = text
			syntaxRaw.raw = rewriteInlineComments(text, findInlineCommentSpans(text, SCSS_COPY_READING))
		}
		else if (typeof syntaxRaw.less === `string`) {
			syntaxRaw.less = text
			syntaxRaw.raw = rewriteInlineComments(text, findInlineCommentSpans(text, LESS_COPY_READING))
		}
		else {
			syntaxRaw.raw = text
		}
	}
	else if (isDeclaration(node)) {
		// The parser keeps a value's trailing whitespace in `raws.value`, out of `decl.value`, except a custom property's; the write is laid out the same way, so a same-pass reader of the value's lineness sees what the next parse would
		let value = isCustomProperty(node.prop) ? text : text.replace(TRAILING_CSS_WHITESPACE, ``)

		if (value !== text) node.raws.value = { raw: text, value }

		node.value = value
	}
	else if (isRule(node)) {
		node.selector = text
	}
	else {
		node.params = text
	}
}
