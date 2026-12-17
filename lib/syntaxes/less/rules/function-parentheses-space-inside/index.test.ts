import lessParser from "postcss-less"
import stylelint from "stylelint"
import { describe, expect, it } from "vitest"

import { pick } from "../../../../../vitest.helpers.ts"
import plugins from "../../../../index.ts"
import { createRule } from "../../../../rules/function-parentheses-space-inside/index.ts"
import { less } from "../../index.ts"

let { ruleName, messages } = createRule(less)

let testRule = createTestRule({ ruleName })

testRule({
	ruleName,
	config: [`never`],
	customSyntax: `postcss-less`,

	accept: [
		{
			// The closing parenthesis of the call stands against the address's, behind the break closing the inline comment
			description: `a call holding an address with a block comment with a closing parenthesis and an inline comment behind it`,
			code: `
				a {
					b: f(url( a/* ) */ // c
					));
				}
			`,
		},
		{
			description: `the same call with its arguments a line down, whose closing parenthesis the parser reads out of the code behind the comment`,
			code: `
				a {
					t: foo(1px // c) calc(
					2px);
				}
			`,
		},
		{
			description: `a call the parser closed on a parenthesis standing in the text of an inline comment, whose space the option would take out of that text`,
			code: `
				a { b: f( 1px // c ) calc(
				2px ); }
			`,
		},
	],

	reject: [
		{
			description: `a call a line below an inline comment, gathered by one the parser opened inside that comment's text: the gathering call is left alone and the one it gathered is spaced where it stands`,
			code: `
				a { b: f(1px // c) calc(
					g( 2 )); }
			`,
			fixed: `
				a { b: f(1px // c) calc(
					g(2)); }
			`,
			warnings: [
				{
					line: 2,
					column: 4,
					message: messages.rejectedOpening,
				},
				{
					line: 2,
					column: 6,
					message: messages.rejectedClosing,
				},
			],
		},
		{
			description: `a \`/*/\` the value parser prints back one character longer than the file spells it: the parenthesis is still found where it stands`,
			code: `a { transform: translate(1px /*/ d */ 2px // keep me\n); }`,
			fixed: `a { transform: translate(1px /*/ d */ 2px // keep me\n); }`,
			line: 1,
			column: 53,
			message: messages.rejectedClosing,
		},
		{
			description: `a separator neither syntax ends a comment on: only the line feed behind it closes the comment, and taking that away would leave the parenthesis inside`,
			code: `a { transform: translate(1px, 2px // keep me\u2028\n); }`,
			fixed: `a { transform: translate(1px, 2px // keep me\u2028\n); }`,
			line: 1,
			column: 46,
			message: messages.rejectedClosing,
		},
		{
			description: `a separator the value parser counts as a word rather than as space: it survives the fix, so the line break it holds keeps the comment closed and the fix goes through`,
			code: `a { transform: translate(1px,\n2px // keep me\n\u2028 ); }`,
			fixed: `a { transform: translate(1px,\n2px // keep me\n\u2028); }`,
			line: 3,
			column: 2,
			message: messages.rejectedClosing,
		},
		{
			description: `inline comment before the closing parenthesis: the parenthesis cannot join the comment's line, so the value is left alone and the warning stands`,
			code: `
				a {
					transform: translate(1px, 2px // keep me
					);
				}
			`,
			fixed: `
				a {
					transform: translate(1px, 2px // keep me
					);
				}
			`,
			line: 3,
			column: 1,
			message: messages.rejectedClosing,
		},
		{
			description: `block comment behind the inline one: the parenthesis lands on its line, which the inline comment does not reach, so the fix goes through`,
			code: `
				a {
					transform: translate(1px, 2px // keep me
					/* and me */
					);
				}
			`,
			fixed: `
				a {
					transform: translate(1px, 2px // keep me
					/* and me */);
				}
			`,
			line: 4,
			column: 1,
			message: messages.rejectedClosing,
		},
		{
			description: `block comment on the inline comment's own line, where the text of the inline one holds it`,
			code: `
				a {
					transform: translate(1px, 2px // keep me /* and me */
					);
				}
			`,
			fixed: `
				a {
					transform: translate(1px, 2px // keep me /* and me */
					);
				}
			`,
			line: 3,
			column: 1,
			message: messages.rejectedClosing,
		},
		{
			description: `block comment before the closing parenthesis: nothing of it depends on a line break, so the fix goes through`,
			code: `
				a {
					transform: translate(1px, 2px /* keep me */
					);
				}
			`,
			fixed: `
				a {
					transform: translate(1px, 2px /* keep me */);
				}
			`,
			line: 3,
			column: 1,
			message: messages.rejectedClosing,
		},
		{
			description: `whitespace holding no line break: the comment on the line above closes before the parenthesis, so the fix goes through`,
			code: `
				a {
					transform: translate(1px, // keep me
					2px  );
				}
			`,
			fixed: `
				a {
					transform: translate(1px, // keep me
					2px);
				}
			`,
			line: 3,
			column: 6,
			message: messages.rejectedClosing,
		},
	],
})

testRule({
	ruleName,
	config: [`always`],
	customSyntax: `postcss-less`,

	accept: [
		{
			description: `a call standing in the text of an inline comment, whose arguments the parser reads out of the code a line below`,
			code: `
				a {
					t: foo( 1px // c ) calc(
					2px );
				}
			`,
		},
		{
			description: `a call the parser closed on a parenthesis standing in the text of an inline comment, where the option would write its space`,
			code: `
				a { b: f(1px // c) calc(
				2px); }
			`,
		},
	],

	reject: [
		{
			description: `inline comment before the closing parenthesis: the parenthesis cannot join the comment's line, so the value is left alone and the warning stands`,
			code: `
				a {
					transform: translate( 1px, 2px // keep me
					);
				}
			`,
			fixed: `
				a {
					transform: translate( 1px, 2px // keep me
					);
				}
			`,
			line: 3,
			column: 1,
			message: messages.expectedClosing,
		},
	],
})

testRule({
	ruleName,
	config: [`never-single-line`],
	customSyntax: `postcss-less`,

	accept: [
		{
			description: `a multi-line call with whitespace inside its parentheses`,
			code: `a { t: translate(\n1px,\n2px\n); }`,
		},
		{
			// Less closes an inline comment on a bare carriage return, which ends the line to it, so the call is broken over lines
			description: `a call a bare carriage return inside an inline comment breaks, the break standing in front of the parenthesis`,
			code: `a { transform: translate(1px, 2px// keep me\r); }`,
		},
	],
})

testRule({
	ruleName,
	config: [`always-single-line`],
	customSyntax: `postcss-less`,

	accept: [
		{
			description: `a single-line call with one space inside either parenthesis`,
			code: `a { t: translate( 1px, 2px ); }`,
		},
	],
})

describe(`a call whose name the parser reads a url token by though no compiler does`, () => {
	it(`leaves it under Less, which reads the parentheses by PostCSS's tokenizer`, async () => {
		expect(await fix(String.raw`a { b: \61 url(a"b.png); }`, `always`)).toEqual({
			fixed: String.raw`a { b: \61 url(a"b.png ); }`,
			left: [`1:16 Expected single space after "(" (@stylistic/less/function-parentheses-space-inside)`],
		})
	})
})

describe(`a bare address whose name is glued to a preceding word`, () => {
	it(`does not warn on the parser's parenthesis inside the address`, async () => {
		let { fixed, left } = await fix(`a { b: fn(a/url(a(b)) x); }`, `always`)

		expect(fixed).toBe(`a { b: fn( a/url(a(b)) x ); }`)
		expect(left).toEqual([])
	})
})

/**
 * Fixes a Less text under a primary of this rule and checks what a lint of the output says.
 * @param code - The text.
 * @param primary - The primary option.
 * @returns What the fix left and what a check of it says.
 */
async function fix (code: string, primary: string): Promise<{
	fixed: string | undefined,
	left: string[],
}> {
	let config = { plugins, rules: { [`@stylistic/less/function-parentheses-space-inside`]: primary }, customSyntax: lessParser }
	let ours = await stylelint.lint({ code, config, fix: true })
	let again = await stylelint.lint({ code: ours.code ?? code, config })

	return { fixed: ours.code, left: pick(again.results).warnings.map((warning) => `${warning.line}:${warning.column} ${warning.text}`) }
}
