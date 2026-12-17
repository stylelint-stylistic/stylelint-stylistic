import type { ChildNode, Container } from "postcss"
import less from "postcss-less"
import scss from "postcss-scss"
import type { PostcssResult } from "stylelint"
import { describe, expect, it } from "vitest"

import { commentTextHead } from "./index.ts"

/**
 * Parses a stylesheet of one block.
 * @param code - The block's content.
 * @param syntax - The syntax the stylesheet is parsed with.
 * @returns The block and a result naming the syntax.
 */
function block (code: string, syntax: typeof less | typeof scss = less): { rule: Container, result: PostcssResult } {
	return { rule: syntax.parse(`a {\n\t${code}\n}`, { from: undefined }).first as Container, result: { opts: { syntax } } as unknown as PostcssResult }
}

describe(`commentTextHead`, () => {
	it(`no raw belongs to later nodes when postcss-less keeps the inline comment as a comment node`, () => {
		let { rule, result } = block(`color: pink // ;;`)

		expect(commentTextHead(rule, `after`, result)).toBeNull()

		let middle = block(`color: pink // ; ;\n\t;\n\ttop: 0;`)

		expect(commentTextHead(middle.rule.last as ChildNode, `before`, middle.result)).toBeNull()

		let bareReturn = block(`color: pink // ;;\r;`)

		expect(commentTextHead(bareReturn.rule, `after`, bareReturn.result)).toBeNull()
	})

	it(`no comment text is filed into later raws`, () => {
		let { rule, result } = block(`color: pink // ; /* c */ ;`)

		expect(commentTextHead(rule.last as ChildNode, `before`, result)).toBeNull()
		expect(commentTextHead(rule, `after`, result)).toBeNull()

		let opened = block(`color: pink // ;`)

		expect(commentTextHead(opened.rule, `after`, opened.result)).toBeNull()

		let variable = block(`@v: pink // ; /* c */ ;`)

		expect(commentTextHead(variable.rule, `after`, variable.result)).toBeNull()

		let inline = block(`color: pink // ; // c ;\n\t;`)

		expect(commentTextHead(inline.rule, `after`, inline.result)).toBeNull()
	})

	it(`no head behind a semicolon of code, behind a block comment the break has closed the comment in front of, or under a parser cutting the comment out of the node`, () => {
		let code = block(`color: pink;;`)

		expect(commentTextHead(code.rule, `after`, code.result)).toBeNull()

		let closed = block(`color: pink // ;\n\t/* c */ ;`)

		expect(commentTextHead(closed.rule, `after`, closed.result)).toBeNull()

		let sass = block(`color: pink // ;;`, scss)

		expect(commentTextHead(sass.rule, `after`, sass.result)).toBeNull()
	})
})
