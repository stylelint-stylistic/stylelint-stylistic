import type { AtRule, Declaration, Root, Rule as PostcssRule } from "postcss"
import type { PostcssResult } from "stylelint"

import { addressTokenSpans } from "../../preprocessor/addressTokenSpans/index.ts"
import { colonTokenIndex } from "../../preprocessor/colonTokenIndex/index.ts"
import { endsWithInlineComment } from "../../preprocessor/endsWithInlineComment/index.ts"
import { findRewrittenCommentSpans } from "../../preprocessor/findRewrittenCommentSpans/index.ts"
import { findSelectorInlineComments, type InlineComment } from "../../preprocessor/findSelectorInlineComments/index.ts"
import { movesEndIntoInlineComment } from "../../preprocessor/movesEndIntoInlineComment/index.ts"
import { printedText, rawsOf, writePrintedText } from "../../preprocessor/printedText/index.ts"
import { inlineCommentReading, readsInlineComments, syntaxKeepsInlineComments } from "../../preprocessor/readsInlineComments/index.ts"
import { restoreRunsFoldedIntoTheText } from "../../preprocessor/restoreRunsFoldedIntoTheText/index.ts"
import { restoreSelectorInlineComments } from "../../preprocessor/restoreSelectorInlineComments/index.ts"
import { searchCopy } from "../../preprocessor/searchCopy/index.ts"
import { toSelectorSourceIndex } from "../../preprocessor/toSelectorSourceIndex/index.ts"
import { writesIntoInlineComment } from "../../preprocessor/writesIntoInlineComment/index.ts"
import { CSS_LINE_BREAK } from "../../regexps.ts"
import { blankComments } from "../../utils/blankComments/index.ts"
import { type CommentSpan, CSS_ADDRESS_AT_RULES, findCommentSpans } from "../../utils/findCommentSpans/index.ts"
import { findInterpolationSpans } from "../../utils/findInterpolationSpans/index.ts"
import { isStandardSyntaxAtRule } from "../../utils/isStandardSyntaxAtRule/index.ts"
import { isStandardSyntaxCombinator } from "../../utils/isStandardSyntaxCombinator/index.ts"
import { isStandardSyntaxDeclaration } from "../../utils/isStandardSyntaxDeclaration/index.ts"
import { isStandardSyntaxFunction } from "../../utils/isStandardSyntaxFunction/index.ts"
import { isStandardSyntaxProperty } from "../../utils/isStandardSyntaxProperty/index.ts"
import { isStandardSyntaxRule } from "../../utils/isStandardSyntaxRule/index.ts"
import { isStandardSyntaxSelector } from "../../utils/isStandardSyntaxSelector/index.ts"
import { isStandardSyntaxValue } from "../../utils/isStandardSyntaxValue/index.ts"
import { nodeSyntax } from "../../utils/nodeSyntax/index.ts"
import type { EmbeddedSource, SyntaxRaw } from "../../utils/typeGuards/index.ts"
import type { SelectorCopies, Syntax } from "../index.ts"

/** The core syntax, plain CSS, which every rule is written for. A root a namespace's syntax reads is refused; every other root is accepted, custom syntaxes without a namespace included. */
export let css: Syntax = {
	// A syntax spelling a double slash as a comment is a namespace's; a file with no custom syntax asks no probe, and one the probe cannot classify stays the core's
	accepts (root: Root, result: PostcssResult): boolean {
		if (root.raws.styledSyntaxRangeStart !== undefined) return false

		if (result.stylelint?.config?.customSyntax === undefined) return true

		let reading = inlineCommentReading(root, result)

		return !reading.answered || !reading.spells
	},
	restore (root: Root): void {
		// PostCSS merges the run behind a seventh hexadecimal digit into the text behind it, and that is the merge a rule would have had to part
		restoreRunsFoldedIntoTheText(root, css)
	},
	embedding: () => ({ indent: ``, multiline: false }),
	// A file on its own stands on no host line, and `postcss-html` keeps the break behind a `<style>` tag out of the root's text. A `<style>` element's root carries its delimiters in `raws.codeBefore` and `raws.codeAfter`; where its content is one line, the closing tag stands on that line and the text closes on the host's, so `no-missing-end-of-source-newline` asks for no break and `no-eol-whitespace` reads its end as the host's
	hostLineEdges (root: Root): { opens: boolean, closes: boolean } {
		// An inline `style` attribute's root is parsed like a `<style>` element's but its trailing run is the root's own, trimmed as a file's
		if ((root.source as EmbeddedSource | undefined)?.inline) return { opens: false, closes: false }

		// `postcss-html` puts the opening delimiter (and any break behind it) in `raws.codeBefore` for every embedded root, so its presence marks a `<style>` element; `codeAfter` is only set on the last element of the page, which is not a reason to treat the others as files
		if (typeof root.raws.codeBefore !== `string`) return { opens: false, closes: false }

		if ((root.source as EmbeddedSource | undefined)?.inline) return { opens: false, closes: false }

		let inputCss = root.source?.input.css
		if (typeof inputCss !== `string`) return { opens: false, closes: false }

		return { opens: false, closes: !CSS_LINE_BREAK.test(inputCss) }
	},
	valueEmbedsHostCode: () => false,
	hostCodeSpans: () => [],
	isStandardAtRule: isStandardSyntaxAtRule,
	isStandardRule: isStandardSyntaxRule,
	isStandardDeclaration: isStandardSyntaxDeclaration,
	isStandardProperty: isStandardSyntaxProperty,
	isStandardValue: isStandardSyntaxValue,
	isStandardSelector: isStandardSyntaxSelector,
	isStandardFunction: isStandardSyntaxFunction,
	isStandardComment: () => true,
	isStandardCombinator: isStandardSyntaxCombinator,
	// The raw PostCSS keeps beside a text holding comments, and the `scss` copy beside that, are read and written where they exist: a root the probe could not classify may still be `postcss-scss`'s
	read: printedText,
	write: writePrintedText,
	inlineComments: inlineCommentReading,
	colonTokenIndex: (before, text, node, result) => colonTokenIndex(before, text, nodeSyntax(node, result), node.source?.input.file),
	addressTokenSpans: (before, text, node, result) => addressTokenSpans(before, text, nodeSyntax(node, result), node.source?.input.file, node),
	commentSpans: (text, node, result) => findCommentSpans(text, inlineCommentReading(node, result)),
	endsWithInlineComment,
	movesEndIntoInlineComment,
	writesIntoInlineComment,
	searchCopy,
	printedComments (node: AtRule | Declaration, text: string, result: PostcssResult): CommentSpan[] {
		let raws = rawsOf(node)
		let pair = raws && typeof raws.scss === `string` ? { rewritten: raws.raw, spelled: raws.scss } : undefined
		// The two copies say where each rewritten comment runs; a pair out of step is read as none
		let inline = pair ? findRewrittenCommentSpans(pair.rewritten, pair.spelled)?.map(({ start, end }) => ({ start, end, isInline: true })) : null
		let { endsOnFormFeed, tokenizes } = inlineCommentReading(node, result)

		// Block comments are found with the inline ones blanked, and a `/*` inside an inline comment opens nothing; a double slash left there is code unless the tokenizer reads such comments, since it leaves some in the text, as inside the parentheses of an address
		// The pair has handed over the genuine `//` comments, and the scan still has to read the `//` comments the pair did not capture, such as one inside an address. A `//` inside a Sass interpolation is code rather than a comment, though, and would otherwise be read to the end of the line, swallowing the code behind it; the interpolation spans are blanked first so the scan never sees it.
		if (inline) {
			let blanked = blankComments(text, inline)
			let masked = blankComments(blanked, findInterpolationSpans(blanked))

			return [...inline, ...findCommentSpans(masked, { spells: tokenizes, tokenizes, endsOnFormFeed })].toSorted((one, other) => one.start - other.start)
		}

		// A double slash is code only to a syntax that neither keeps inline comments in the text nor reads them with its tokenizer, as plain CSS, unless a pair out of step says it rewrote one
		let spellsInlineComments = text.includes(`//`) && (pair !== undefined || tokenizes || syntaxKeepsInlineComments(nodeSyntax(node, result)))

		return findCommentSpans(text, { spells: spellsInlineComments, tokenizes, endsOnFormFeed })
	},
	requiresTrailingSemicolon: () => false,
	trailingCommentSemicolon: () => null,
	// A parser leaving a `//` comment in a node's text is `postcss-less`, read by the less namespace
	closingSemicolonIsCommentText: () => false,
	commentTextHead: () => null,
	// Only `postcss-less` ends a `//` comment short of the break the language closes it on
	inlineCommentCode: () => null,
	// Both marks are `postcss-less`'s, read by the less namespace
	readsRuleParams: () => false,
	// No at-rule of plain CSS declares a variable, so none carries a value to walk
	atRuleVariableValue: () => null,
	spellsOwnArithmetic: readsInlineComments,
	// Plain CSS divides inside a math function alone, whose arguments the separator rules pass over
	readsSlashAsOperator: () => false,
	// An exponent belongs to a CSS number: `1E5PX` is one dimension whose number is `1E5`
	readsNumberWithExponent: () => true,
	// An escape and a hyphen are both code points of an identifier: `10PX\*2REM` has the unit `PX\*2REM` and `10PX-2REM` the unit `PX-2REM`
	readsUnitAsIdentifier: () => true,
	// CSS reads an at-rule name ASCII case-insensitively
	readsUpperCaseAtRuleName: () => true,
	// A stylesheet's own text holds its escapes as written
	readsBackslashesAsWritten: () => true,
	// A quotation mark inside a bare address is a character of it: `URL(a"b"c)` is a bad-url token to the first `)`, as lightningcss reads it
	readsQuoteInsideAddressAsString: () => false,
	addressAtRules: () => CSS_ADDRESS_AT_RULES,
	// Whitespace behind an at-rule's name only parts it from the prelude: `@import"x"` is `@import "x"`
	readsWhitespaceBehindAtRuleName: () => false,
	// A preprocessor's interpolations are read over plain CSS too, since a rule reading the inside of a `#{…}` as CSS would rewrite it
	interpolationSpans: findInterpolationSpans,
	selectorCopies (rule: PostcssRule): SelectorCopies {
		let selectorRaws: SyntaxRaw | undefined = rule.raws.selector
		let selector = selectorRaws ? selectorRaws.raw : rule.selector
		let inlineComments: InlineComment[] | undefined

		// Scanned on the first question that needs them; most call sites never ask
		function commentsOf (): InlineComment[] {
			inlineComments ??= findSelectorInlineComments(selector, selectorRaws && selectorRaws.scss)

			return inlineComments
		}

		return {
			selector,
			get comments (): InlineComment[] {
				return commentsOf()
			},
			toSourceIndex: (index: number) => toSelectorSourceIndex(index, commentsOf()),
			sourceSpelling (text: string, rawIndex: number): string {
				if (!selectorRaws || typeof selectorRaws.scss !== `string`) return text

				return selectorRaws.scss.slice(toSelectorSourceIndex(rawIndex, commentsOf()), toSelectorSourceIndex(rawIndex + text.length, commentsOf()))
			},
			write (fixedSelector: string): void {
				if (selectorRaws) {
					selectorRaws.raw = fixedSelector

					// The stringifier reads the spelled copy, so the fix reaches it too
					if (typeof selectorRaws.scss === `string`) selectorRaws.scss = restoreSelectorInlineComments(fixedSelector, commentsOf())
				}
				else {
					rule.selector = fixedSelector
				}
			},
		}
	},
}
