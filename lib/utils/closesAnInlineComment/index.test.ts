import valueParser, { type FunctionNode } from "postcss-value-parser"
import { describe, expect, it } from "vitest"

import { closesAnInlineComment } from "./index.ts"

/**
 * The call a text holds, which is its first node.
 * @param text - The text.
 * @returns The call.
 */
function callOf (text: string): FunctionNode {
	let node = valueParser(text).nodes[0]

	if (node?.type !== `function`) throw new Error(`The text holds no call`)

	return node
}

describe(`closesAnInlineComment`, () => {
	// f(1 2): the `(` at 1, the `)` at 5
	let call = callOf(`f(1 2)`)

	it(`an inline comment wholly inside the parentheses`, () => {
		expect(closesAnInlineComment(call, [{ start: 2, end: 4, isInline: true }])).toBe(true)
	})

	it(`an inline comment opening where the call does`, () => {
		expect(closesAnInlineComment(call, [{ start: 0, end: 4, isInline: true }])).toBe(false)
	})

	it(`an inline comment closing on the parenthesis itself`, () => {
		expect(closesAnInlineComment(call, [{ start: 2, end: 5, isInline: true }])).toBe(false)
	})

	it(`an inline comment running past the call`, () => {
		expect(closesAnInlineComment(call, [{ start: 2, end: 8, isInline: true }])).toBe(false)
	})

	it(`an inline comment in front of the call`, () => {
		expect(closesAnInlineComment(call, [{ start: -3, end: 0, isInline: true }])).toBe(false)
	})

	it(`a block comment inside, which no syntax ends a line at`, () => {
		expect(closesAnInlineComment(call, [{ start: 2, end: 4, isInline: false }])).toBe(false)
	})

	it(`a block comment inside beside a qualifying inline one`, () => {
		expect(closesAnInlineComment(call, [{ start: 2, end: 3, isInline: false }, { start: 3, end: 4, isInline: true }])).toBe(true)
	})
})
