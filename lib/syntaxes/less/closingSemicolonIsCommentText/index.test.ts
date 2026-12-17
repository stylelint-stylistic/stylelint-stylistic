import type { ChildNode, Container, Parser, Root } from "postcss"
import less, { parse as parseLess } from "postcss-less"
import scss from "postcss-scss"
import type { PostcssResult } from "stylelint"
import { describe, expect, it } from "vitest"

import { closingSemicolonIsCommentText, closingSemicolonMayBeCommentText } from "./index.ts"

/**
 * Asks about the last node of the one block of a stylesheet.
 * @param code - The node closing the block, spelled inside it.
 * @param syntax - The syntax the stylesheet is parsed with.
 * @returns What the util makes of that node.
 */
function closing (code: string, syntax: { parse: Parser } = less): boolean {
	let root = syntax.parse(`a {\n\t${code}\n}`, { from: undefined }) as Root
	let block = root.first as Container
	let result = { opts: { syntax } } as unknown as PostcssResult
	let node = block.last

	if (!node) throw new Error(`The block holds no node`)

	return closingSemicolonIsCommentText(node, result)
}

/**
 * Asks the wider reading about the last node of the one block.
 * @param code - The node closing the block, spelled inside it.
 * @returns What the reading makes of that node.
 */
function mayBe (code: string): boolean {
	let root = parseLess(`a {\n\t${code}\n}`, { from: undefined }) as Root
	let block = root.first as Container
	let result = { opts: { syntax: less } } as unknown as PostcssResult
	return closingSemicolonMayBeCommentText(block.last as ChildNode, result)
}

describe(`closingSemicolonIsCommentText`, () => {
	it(`a declaration of an ordinary property, its important flag included, a mixin call and a detached ruleset call, the semicolon in the text of the comment behind each`, () => {
		expect(closing(`color: pink // ;`)).toBe(false)
		expect(closing(`color: pink !important // ;`)).toBe(false)
		expect(closing(`.m() // ;`)).toBe(false)
		expect(closing(`@dr() // ;`)).toBe(false)
	})

	it(`a custom property behind a bare entity Less's comment-and-entity loop consumes whole — a word, a string, a bracketed group, a call, a call nested in a call's argument list, a call carrying a parenthesis inside a quoted argument — a string holding an important-looking flag among them, and one behind an important-looking flag in the comment rather than the value`, () => {
		expect(closing(`--x: pink // ;`)).toBe(false)
		expect(closing(`--x: "s" // ;`)).toBe(false)
		expect(closing(`--x: [a] // ;`)).toBe(false)
		expect(closing(`--x: f(x) // ;`)).toBe(false)
		expect(closing(`--x: calc(var(--y)) // ;`)).toBe(false)
		expect(closing(`--x: f("(") // ;`)).toBe(false)
		expect(closing(`--x: "! important" // ;`)).toBe(false)
		expect(closing(`--x: pink // note !important here ;`)).toBe(false)
	})

	it(`a custom property behind anything that loop cannot consume whole — an important flag, a bare parenthesized group, a bracketed group nesting another, an assignment, a division, a brace — a variable and an at-rule, which Less may read to the semicolon with a reader that knows no double slash`, () => {
		expect(closing(`--x: pink !important // ;`)).toBe(false)
		expect(closing(`--x: (a) // ;`)).toBe(false)
		expect(closing(`--x: [[a]] // ;`)).toBe(false)
		expect(closing(`--x: a=b // ;`)).toBe(false)
		expect(closing(`--x: 1 / 2 // ;`)).toBe(false)
		expect(closing(`--x: {a} // ;`)).toBe(false)
		expect(closing(`@v: pink // ;`)).toBe(false)
		expect(closing(`@extend .b // ;`)).toBe(false)
		expect(closing(`@dr$() // ;`)).toBe(false)
	})

	it(`a semicolon of code, behind the line break closing the comment, behind a double slash of an address or with no comment at all, and a comment with no semicolon behind it`, () => {
		expect(closing(`color: pink // c\n;`)).toBe(false)
		expect(closing(`background: url(//a) ;`)).toBe(false)
		expect(closing(`color: pink;`)).toBe(false)
		expect(closing(`color: pink // c`)).toBe(false)
	})

	it(`a node a declaration follows, which the semicolon closes whatever the block's flag says, and the last node of a block the semicolon leaves unclosed with a comment behind it`, () => {
		let block = parseLess(`a {\n\tcolor: pink // ;\n\t;\n\ttop: 0\n}`, { from: undefined }).first as Container
		let result = { opts: { syntax: less } } as unknown as PostcssResult

		expect(closingSemicolonIsCommentText(block.first as ChildNode, result)).toBe(false)
		expect(closing(`color: pink // c\n/* d */`)).toBe(false)
	})

	it(`a semicolon that may be comment text behind every declaration and bodiless at-rule the comment is open behind, those the strict reading believes the flag of included, and behind no comment and no node the parser closed on code`, () => {
		expect(mayBe(`@v: pink // ;`)).toBe(false)
		expect(mayBe(`@extend .b // ;`)).toBe(false)
		expect(mayBe(`@include x // ;`)).toBe(false)
		expect(mayBe(`--x: pink !important // ;`)).toBe(false)
		expect(mayBe(`color: pink // ;`)).toBe(false)
		expect(mayBe(`@v: pink // c\n;`)).toBe(false)
		expect(mayBe(`@v: pink;`)).toBe(false)
		expect(mayBe(`color: pink; // ;`)).toBe(false)
	})

	it(`the same comment read by a parser that cuts it out of the node itself`, () => {
		expect(closing(`color: pink // ;`, scss)).toBe(false)
		expect(closing(`color: pink // c\f;`, scss)).toBe(false)
	})
})
