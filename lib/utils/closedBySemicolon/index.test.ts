import { type ChildNode, type Container, type Declaration, parse, type Rule } from "postcss"
import less, { parse as parseLess } from "postcss-less"
import type { PostcssResult } from "stylelint"
import { describe, expect, it } from "vitest"

import { css } from "../../syntaxes/css/index.ts"
import type { Syntax } from "../../syntaxes/index.ts"

import { closedBySemicolon, closesADeclarationBlock, trailingSemicolonAsked, valueAsClosed } from "./index.ts"

/** The core, told that a `//` comment holds code behind a carriage return, as the Less syntax tells it. */
const CARRIAGE_RETURN_READER: Syntax = {
	...css,
	inlineCommentCode: (comment) => {
		let content = `${comment.raws.left ?? ``}${comment.text}`
		let index = content.indexOf(`\r`)

		return index === -1 ? null : ` `.repeat(index) + content.slice(index)
	},
}

const TRAILING = `@stylistic/declaration-block-trailing-semicolon`
const SEMICOLON_SPACE = `@stylistic/declaration-block-semicolon-space-before`
const SCSS_TRAILING = `@stylistic/scss/declaration-block-trailing-semicolon`

describe(`closesADeclarationBlock`, () => {
	it(`the last node of a block other than a comment, and one in front of it`, () => {
		expect(closes(`b: c; d: e; /* x */`, 1)).toBe(true)
		expect(closes(`b: c; d: e; /* x */`, 0)).toBe(false)
	})

	it(`a node behind which an inline comment is ended by a bare carriage return, with code behind it, other than semicolons`, () => {
		expect(closes(`b: c; // x\r d: e;`, 0)).toBe(false)
		expect(closes(`@extend .b; // x\r .m();`, 0)).toBe(false)
		expect(closes(`b: c; // x\r ; ;`, 0)).toBe(true)
		expect(closes(`b: c; // \r d: e;`, 0)).toBe(false)
		// The parser ends the comment on the carriage return, as Less does, so the declaration behind it is a node under every syntax
		expect(closes(`b: c; // x\r d: e;`, 0, css)).toBe(false)
	})
})

describe(`trailingSemicolonAsked`, () => {
	it(`a configuration listing the rule under neither of its options, or not at all`, () => {
		expect(asked(`a { b: }`, {})).toBeUndefined()
		expect(asked(`a { b: }`, { "@stylistic/color-hex-case": `lower` })).toBeUndefined()
		expect(asked(`a { b: }`, { [TRAILING]: `sometimes` })).toBeUndefined()
	})

	it(`a live always, which closes the last declaration of a block whether the file writes a semicolon behind it or not`, () => {
		expect(asked(`a { b: }`, { [TRAILING]: `always` })).toBe(true)
		expect(asked(`a { b: ; }`, { [TRAILING]: `always` })).toBe(true)
		expect(asked(`a { b: ; /*c*/ }`, { [TRAILING]: `always` })).toBe(true)
	})

	it(`a live never, behind which no semicolon stands whether the file writes one to take away or none`, () => {
		expect(asked(`a { b: ; }`, { [TRAILING]: `never` })).toBe(false)
		expect(asked(`a { b: }`, { [TRAILING]: `never` })).toBe(false)
	})

	it(`a rule whose fix the configuration turned off, which reports and moves nothing`, () => {
		expect(asked(`a { b: }`, { [TRAILING]: [`always`, { disableFix: true }] })).toBeUndefined()
	})

	it(`a rule a disable comment silences over the declaration, whose fix Stylelint then declines, and one the configuration reads past such comments`, () => {
		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled({ [TRAILING]: `always` }, { [TRAILING]: [{ start: 1 }] }))).toBeUndefined()
		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled({ [TRAILING]: `always` }, { all: [{ start: 1, end: 1 }] }))).toBeUndefined()
		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled({ [TRAILING]: `always` }, { [TRAILING]: [{ start: 2 }] }))).toBe(true)
		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled({ [TRAILING]: `always` }, { [TRAILING]: [{ start: 1 }] }, true))).toBe(true)
	})

	it(`a secondary option the rule refuses, under which it runs no check at all`, () => {
		expect(asked(`a { b: }`, { [TRAILING]: [`always`, { ignore: `bogus` }] })).toBeUndefined()
		expect(asked(`a { b: }`, { [TRAILING]: [`always`, { ignored: `single-declaration` }] })).toBeUndefined()
		expect(asked(`a { c: red; b: }`, { [TRAILING]: [`always`, { ignore: [`single-declaration`], severity: `warning` }] })).toBe(true)
	})

	it(`a block of one declaration the rule is told to pass over, and one of two it is not`, () => {
		expect(asked(`a { b: }`, { [TRAILING]: [`always`, { ignore: `single-declaration` }] })).toBeUndefined()
		expect(asked(`a { c: red; b: }`, { [TRAILING]: [`always`, { ignore: `single-declaration` }] })).toBe(true)
	})

	it(`a declaration that is not the one its block ends on, whose semicolon the rule is not about`, () => {
		expect(asked(`a { b: ; c: red }`, { [TRAILING]: `never` }, 0)).toBeUndefined()
	})

	it(`a declaration behind which a Less inline comment holds a declaration past a bare carriage return, which the rule passes over, and one holding a semicolon there, which the value's own semicolon now keeps the rule from touching`, () => {
		expect(askedUnderLess(`a {\n\tcolor: pink; // c\r top: 0;\n}`)).toBeUndefined()
		expect(askedUnderLess(`a {\n\tcolor: pink; // c\r;\n}`)).toBeUndefined()
	})

	it(`a declaration standing at the top level of a stylesheet, which ends no declaration block`, () => {
		expect(trailingSemicolonAsked(parse(`b: `).first as Declaration, result({ [TRAILING]: `always` }))).toBeUndefined()
	})

	it(`a custom property a comment stands behind, whose semicolon never takes away by moving the comment into the value`, () => {
		expect(asked(`a { --b: ; /*c*/ }`, { [TRAILING]: `never` })).toBe(false)
		expect(asked(`a { --b: ; }`, { [TRAILING]: `never` })).toBe(false)
	})

	it(`the rule listed under the namespace of another syntax, which reads the same plain CSS file`, () => {
		expect(asked(`a { b: }`, { [SCSS_TRAILING]: `always` })).toBe(true)
		expect(asked(`a { b: ; }`, { [SCSS_TRAILING]: `never` })).toBe(false)
	})

	it(`the copy reading the root, where the rule is listed under two namespaces: the core's over plain CSS, listed first or second, else the first listed`, () => {
		expect(asked(`a { b: }`, { [TRAILING]: `always`, [SCSS_TRAILING]: `never` })).toBe(true)
		expect(asked(`a { b: }`, { [SCSS_TRAILING]: `never`, [TRAILING]: `always` })).toBe(true)
		expect(asked(`a { b: }`, { [SCSS_TRAILING]: `never`, "@stylistic/less/declaration-block-trailing-semicolon": `always` })).toBe(false)
	})

	it(`a disable comment silencing the copy reading the root, which no other copy takes over`, () => {
		let rules = { [TRAILING]: `always`, [SCSS_TRAILING]: `never` }

		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled(rules, { [SCSS_TRAILING]: [{ start: 1 }] }))).toBe(true)
		expect(trailingSemicolonAsked(declarationOf(`a { b: }`, -1), disabled(rules, { [TRAILING]: [{ start: 1 }] }))).toBeUndefined()
	})
})

describe(`closedBySemicolon`, () => {
	it(`the file as it stands, where the rule is not configured`, () => {
		expect(closed(`a { b: ; }`, {})).toBe(true)
		expect(closed(`a { b: }`, {})).toBe(false)
		expect(closed(`a { b: /*c*/ }`, {})).toBe(false)
	})

	it(`the file as the rule will leave it, whichever way it stands`, () => {
		expect(closed(`a { b: }`, { [TRAILING]: `always` })).toBe(true)
		expect(closed(`a { b: ; }`, { [TRAILING]: `never` })).toBe(false)
	})
})

describe(`valueAsClosed`, () => {
	it(`the value as it stands, where no live never is to take the run in front of the semicolon away`, () => {
		expect(value(`a { b: ; }`, {})).toBe(` `)
		expect(value(`a { b: ; }`, { [TRAILING]: `always` })).toBe(` `)
		expect(value(`a { b: ; }`, { [TRAILING]: [`never`, { disableFix: true }] })).toBe(` `)
		expect(value(`a { b: }`, { [TRAILING]: `never` })).toBe(``)
	})

	it(`the value less the run a live never takes away with the semicolon`, () => {
		expect(value(`a { b: ; }`, { [TRAILING]: `never` })).toBe(``)
		expect(value(`a { b:  ; }`, { [TRAILING]: `never` })).toBe(``)
		expect(value(`a { b: x ; }`, { [TRAILING]: `never` })).toBe(`x`)
		expect(value(`a { --b: /*c*/ ; }`, { [TRAILING]: `never` })).toBe(` /*c*/`)
	})

	it(`a custom property whose value is a comment with no run for the block, closing it with no semicolon, over whose end a live always writes the whitespace the semicolon rules ask for, while a wordless value keeps its run`, () => {
		let rules = { [TRAILING]: `always`, [SEMICOLON_SPACE]: `always` }

		expect(value(`a { --b:/*c*/}`, rules)).toBe(`/*c*/ `)
		expect(value(`a { --b:/*c*/}`, { [TRAILING]: `always`, [SEMICOLON_SPACE]: `never` })).toBe(`/*c*/`)
		expect(value(`a { --b:/*c*/}`, { [SEMICOLON_SPACE]: `always` })).toBe(`/*c*/`)
		expect(value(`a { --b:}`, rules)).toBe(``)
	})

	it(`a flag behind the value, whose raw is what never trims and the value stays as it is`, () => {
		expect(value(`a { b: x !important ; }`, { [TRAILING]: `never` })).toBe(`x`)
	})

	it(`the run a never under another namespace takes away over plain CSS only where no core copy reads the root`, () => {
		expect(value(`a { b: ; }`, { [SCSS_TRAILING]: `never` })).toBe(``)
		expect(value(`a { b: ; }`, { [SCSS_TRAILING]: `never`, [TRAILING]: `always` })).toBe(` `)
		expect(value(`a { b: ; }`, { [SCSS_TRAILING]: `never`, [TRAILING]: [`always`, { disableFix: true }] })).toBe(` `)
	})

	it(`a declaration that is not the one its block ends on, whose value the rule leaves as it stands`, () => {
		expect(value(`a { b: x ; c: y }`, { [TRAILING]: `never` }, 0)).toBe(`x `)
		expect(value(`a { b: x ; c: y }`, { [TRAILING]: `always`, [SEMICOLON_SPACE]: `always` }, 0)).toBe(`x `)
		expect(value(`a { --b:/*c*/; c: y }`, { [TRAILING]: `always`, [SEMICOLON_SPACE]: `always` }, 0)).toBe(`/*c*/`)
	})
})

/**
 * Asks what the trailing-semicolon rule will leave behind a declaration of a stylesheet's first rule, the last one unless told otherwise.
 * @param code - The stylesheet.
 * @param rules - The rules the configuration lists.
 * @param [index] - Which declaration of the rule to ask about, counted from the front.
 * @returns What `trailingSemicolonAsked` answers.
 */
function asked (code: string, rules: Record<string, unknown>, index: number = -1): boolean | undefined {
	return trailingSemicolonAsked(declarationOf(code, index), result(rules))
}

/**
 * Asks whether a semicolon closes the last declaration of a stylesheet's first rule.
 * @param code - The stylesheet.
 * @param rules - The rules the configuration lists.
 * @returns What `closedBySemicolon` answers.
 */
function closed (code: string, rules: Record<string, unknown>): boolean {
	return closedBySemicolon(declarationOf(code, -1), result(rules))
}

/**
 * Reads the value of a declaration of a stylesheet's first rule as the trailing-semicolon rule will leave it, the last one unless told otherwise.
 * @param code - The stylesheet.
 * @param rules - The rules the configuration lists.
 * @param [index] - Which declaration of the rule to ask about, counted from the front.
 * @returns The value.
 */
function value (code: string, rules: Record<string, unknown>, index: number = -1): string {
	return valueAsClosed(css, declarationOf(code, index), result(rules))
}

/**
 * Parses a stylesheet and picks a declaration of its first rule.
 * @param code - The stylesheet.
 * @param index - Which declaration to pick, counted from the front, or from the back where negative.
 * @returns The declaration.
 */
function declarationOf (code: string, index: number): Declaration {
	let rule = parse(code).first as Rule
	let declarations = rule.nodes.filter((node) => node.type === `decl`)

	return declarations.at(index) as Declaration
}

/**
 * Builds the least of a Stylelint result that holds a configuration.
 * @param rules - The rules the configuration lists.
 * @returns The result.
 */
function result (rules: Record<string, unknown>): PostcssResult {
	return { stylelint: { config: { rules } } } as unknown as PostcssResult
}

/**
 * Builds the least of a Stylelint result that holds a configuration and the ranges disable comments opened.
 * @param rules - The rules the configuration lists.
 * @param disabledRanges - The ranges, by the rule name a comment opened them under.
 * @param [ignoreDisables] - Whether the configuration ignores the disable comments.
 * @returns The result.
 */
function disabled (rules: Record<string, unknown>, disabledRanges: Record<string, object[]>, ignoreDisables?: boolean): PostcssResult {
	return { stylelint: { config: { rules, ignoreDisables }, disabledRanges } } as unknown as PostcssResult
}

/**
 * Asks whether a node of a Less stylesheet's first rule closes its block.
 * @param code - The rule's content.
 * @param index - Which node of the rule to ask about.
 * @param syntax - The syntax the question is asked under, one reading the code behind a carriage return unless told otherwise.
 * @returns What `closesADeclarationBlock` answers.
 */
function closes (code: string, index: number, syntax: Syntax = CARRIAGE_RETURN_READER): boolean {
	let rule = parseLess(`a {\n\t${code}\n}`, { from: undefined }).first as Container

	return closesADeclarationBlock(syntax, rule.nodes?.[index] as ChildNode)
}

/**
 * Asks what a live `never` of the Less namespace will leave behind the first declaration of a Less stylesheet's first rule.
 * @param code - The stylesheet.
 * @returns What `trailingSemicolonAsked` answers.
 */
function askedUnderLess (code: string): boolean | undefined {
	let root = parseLess(code, { from: undefined })
	let decl = (root.first as Container).nodes?.[0] as Declaration
	let rules = { "@stylistic/less/declaration-block-trailing-semicolon": `never` }

	return trailingSemicolonAsked(decl, { opts: { syntax: less }, root, stylelint: { config: { customSyntax: `postcss-less`, rules } } } as unknown as PostcssResult)
}
