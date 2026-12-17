/**
 * The regular expressions the rules and utils read a stylesheet with, written and explained once.
 *
 * A name says what the expression matches; one opening with `EVERY_` carries the `g` flag and is read only with `match`, `matchAll`, `replace`, `replaceAll` or `split`, never `test` or `exec`, which keep `lastIndex`.
 */

/** `aspect-ratio`, any case. */
export const ASPECT_RATIO_PROPERTY = /^aspect-ratio$/iu

/** The first line break, captured. */
export const CAPTURED_LINE_BREAK = /(\r?\n)/u

/** The colon a declaration's `raws.between` opens with, with the whitespace around it. */
export const COLON_AND_WHITESPACE = /^[ \t\n\r\f]*:[ \t\n\r\f]*/u

/** A hex color anywhere. */
export const CONTAINS_HEX_COLOR = /#[\da-z]+/iu

/** A Windows break alone; narrow since `max-empty-lines` and `indentation` ask about the pair. */
export const CRLF = /\r\n/u

/** A break to the grammar, asking whether a backslash opens an escape: line feed, carriage return or form feed; a backslash before any is a delimiter, so `10PX\` and a break is the dimension `10PX`. */
export const CSS_LINE_BREAK = /[\n\r\f]/u

/** One decimal digit. */
export const DIGIT = /\d/u

/** Two breaks with only horizontal whitespace between them. */
export const EMPTY_LINE = /\r?\n[\t ]*\r?\n/u

/** Every backslash before a slash, which escapes nothing to the tokenizer: `\/*` opens a comment. */
export const EVERY_BACKSLASH_IN_FRONT_OF_A_SLASH = /\\(?=\/)/gu

/** Every run of ASCII lower-case letters, the only letters whose case CSS reads: unit identifiers and keywords are ASCII case-insensitive, so `é` and `É` are two identifiers and `ß` has no upper case that is the same one. */
export const EVERY_ASCII_LOWER_CASE_RUN = /[a-z]+/gu

/** Every run of ASCII upper-case letters, the counterpart of the one above. */
export const EVERY_ASCII_UPPER_CASE_RUN = /[A-Z]+/gu

/** Every block comment delimiter. */
export const EVERY_COMMENT_DELIMITER = /(\*\/|\/\*)/gu

/** Every character `max-empty-lines` writes a space or a tab of a kept line of spaces as while it collapses runs of empty lines: U+E000 and U+E001, from Unicode's private use area. */
export const EVERY_KEPT_LINE_MASK = /[\uE000\uE001]/gu

/** Every space and every tab. */
export const EVERY_SPACE_OR_TAB = /[ \t]/gu

/** The properties spelling grid rows as strings, any case. */
export const GRID_AREAS_PROPERTY = /^(?:grid-template-areas|grid-template|grid)$/iu

/** Every run of tokenizer whitespace; a no-break space and a vertical tab are words. The narrowing of `\s+`. */
export const EVERY_CSS_WHITESPACE_RUN = /[ \t\n\r\f]+/gu

/** Every run of breaks leaving an empty line, the first break captured; a stray semicolon may stand between two breaks, where a neighbor takes it out and leaves whitespace. */
export const EVERY_EMPTY_LINE_RUN = /(\r?\n)(?:[\t ;]*\r?\n)+/gu

/** Every escape, quoted run and block comment. */
export const EVERY_ESCAPE_STRING_OR_BLOCK_COMMENT = /\\.|"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|\/\*.*?\*\//gsu

/** {@link EVERY_ESCAPE_STRING_OR_BLOCK_COMMENT} plus `//`. */
export const EVERY_ESCAPE_STRING_OR_COMMENT = /\\.|\/\/|"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|\/\*.*?\*\//gsu

/** {@link SCSS_INTERPOLATION}, {@link LESS_INTERPOLATION} and {@link PSV_INTERPOLATION} in one; only the Sass one crosses a break. {@link TPL_INTERPOLATION} is left out: bare braces in a value are likelier a string or a comment. */
export const EVERY_INTERPOLATION = /#\{[\s\S]+?\}|@\{.+?\}|\$\(.+?\)/gu

/** A line terminator as `postcss-styled-syntax` counts host lines: a Windows pair as one, a line feed, a bare carriage return or either Unicode separator, no form feed; PostCSS counts line feeds alone. */
export const EVERY_JS_LINE_TERMINATOR = /\r\n|[\n\r\u2028\u2029]/gu

/** Every quotation mark, either kind. */
export const EVERY_QUOTATION_MARK = /["']/gu

/** A character {@link EVERY_KEPT_LINE_MASK} matches. */
export const KEPT_LINE_MASK = /[\uE000\uE001]/u

/** A byte order mark opening a text, which PostCSS prints back in front of a root whose input carried one. */
export const LEADING_BYTE_ORDER_MARK = /^\uFEFF/u

/** Every parenthesis, either kind. */
export const EVERY_PARENTHESIS = /[()]/gu

/** Every character but a line feed, the one character PostCSS counts a line by: a carriage return, bare or opening a Windows pair, matches with the rest. */
export const EVERY_CHARACTER_BUT_A_LINE_FEED = /[^\n]/gu

/** A line feed, the one character PostCSS counts a line by. */
export const LINE_FEED = /\n/u

/** Every run of breaks as PostCSS reads them, a Windows pair and a line feed alike, nothing between them: what `max-empty-lines` collapses, whichever way each break is spelled. */
export const EVERY_RUN_OF_LINE_BREAKS = /(?:\r?\n)+/gu

/** Every run of breaks with the lines of nothing but spaces and tabs between them: the run {@link EVERY_RUN_OF_LINE_BREAKS} matches once those lines are emptied. */
export const EVERY_RUN_OF_LINE_BREAKS_PAST_BLANK_LINES = /\r?\n(?:[ \t]*\r?\n)*/gu

/** The run of breaks a text opens with, with the spaces and tabs in front of it and the lines of nothing but them between them: {@link LEADING_LINE_BREAK_RUN} once those are trimmed. */
export const LEADING_LINE_BREAK_RUN_PAST_BLANK_LINES = /^[ \t]*\r?\n(?:[ \t]*\r?\n)*/u

/** Every line ending in a break, break included. */
export const EVERY_LINE_WITH_BREAK = /[^\n]*\n/gu

/** Every break, a pair's carriage return included; a split keeps neither. */
export const EVERY_LINE_BREAK = /\r?\n/gu

/** Every break and the indentation behind it, where content or the end follows, the break captured; the indentation is tokenizer whitespace short of a break, form feed and bare carriage return among it, which a fix stopping at spaces and tabs wrote nothing over. */
export const EVERY_LINE_BREAK_AND_INDENT = /(\r?\n)(?:[ \t\f]|\r(?!\n))*(?=\S|$)/gu

/** The indentation of every content line, captured; the line start is spelled since `m` also begins a line after the two Unicode separators. */
export const EVERY_LINE_INDENT_WITH_CONTENT = /(?:^|\n)([\t ]*)\S/gu

/** The spaces each content line is indented by, tabs excluded; the line start is spelled as in {@link EVERY_LINE_INDENT_WITH_CONTENT}. */
export const EVERY_LINE_SPACE_INDENT = /(?<=^|\n) *(?=\S)/gu

/** Every semicolon. */
export const EVERY_SEMICOLON = /;/gu

/** Every space. */
export const EVERY_SPACE = / /gu

/** Every tab. */
export const EVERY_TAB = /\t/gu

/** Every whitespace character. */
export const EVERY_WHITESPACE = /\s/gu

/** A browser extension's `__MSG_…__`. */
export const EXTENSION_MESSAGE = /__MSG_\S+__/u

/** A form feed: whitespace to the tokenizer and no line to PostCSS's counter, but the character `postcss-less` 8 ends an inline comment on where Less keeps it in the comment's text. */
export const FORM_FEED = /\f/u

/** A fraction opening on its point. */
export const FRACTION_WITHOUT_LEADING_ZERO = /(?:\D|^)(\.\d+)/u

/** A fraction behind zeros, the zeros captured apart. */
export const FRACTION_WITH_LEADING_ZEROS = /(?:\D|^)(0+)(\.\d+)/u

/** A fraction ending in zeros, the kept digits captured apart. */
export const FRACTION_WITH_TRAILING_ZEROS = /\.(\d{0,100}?)(0+)(?:\D|$)/u

/** A leading hex color. */
export const HEX_COLOR = /^#[\da-z]+/iu

/** The one whitespace character closing a hexadecimal escape; a Windows pair counts as one. */
export const HEX_ESCAPE_TERMINATOR = /^(?:\r\n|[ \t\n\r\f])$/u

/** A hexadecimal escape with the one whitespace character closing it, a Windows pair counting as one. */
export const HEX_ESCAPE_WITH_TERMINATOR = /\\[\da-f]{1,6}(?:\r\n|[ \t\n\r\f])/iu

/** One UTF-16 unit of a CSS identifier, an escape aside; a surrogate half answers for itself, so every character above the basic plane counts. */
export const IDENTIFIER_CODE_POINT = /[\w\-\u00B7\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u037D\u037F-\u1FFF\u200C-\u200D\u203F\u2040\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uD800-\uDFFF\uF900-\uFDCF\uFDF0-\uFFFD]/u

/** Every `(` of a bare address as the compilers read one: `url`, in either case, that no identifier character, astral character, `#`, `@` or backslash joins to a longer name — lightningcss reads `#url(a b)`, `@url(a b)` and `𝒳url(a b)` as calls, and Sass and Less refuse them or read them so — where no quotation mark follows the whitespace the `(` opens with. The identifier class is {@link IDENTIFIER_CODE_POINT}, so the two never part, with the astral range spelled beside it since under the `u` flag a lookbehind steps back by code point and the class's surrogate halves answer for none. The name is read as spelled: `u\rl(` and `\75 rl(`, which `namesAnAddress` reads as the name, are not opened here, and an escape closing right in front of the name is the caller's to refuse. What the tokenizer makes of the word in front of `url` is not asked: the compilers read the parentheses as an address behind a comma or a solidus glued to the name as behind a space, and refuse the declaration behind a glued `!` in either spelling. */
export const EVERY_BARE_ADDRESS_OPENING = new RegExp(`(?<!${IDENTIFIER_CODE_POINT.source}|[\\u{10000}-\\u{10FFFF}#@\\\\])url\\((?![\\t\\n\\f\\r ]*["'])`, `giu`)

/** The run of {@link IDENTIFIER_CODE_POINT} characters a text ends in, where a call's name stands in front of its `(`; built from that class, so the two never part. */
export const TRAILING_IDENTIFIER_RUN = new RegExp(`${IDENTIFIER_CODE_POINT.source}+$`, `u`)

/** An ASCII letter a text ends in, behind which `style-search` opens a call's arguments at a `(`. */
export const ENDS_WITH_ASCII_LETTER = /[a-z]$/iu

/** An escape a text ends in, behind an even run of backslashes: a backslash and one character that is no hexadecimal digit and no line break, or up to six hexadecimal digits with the one whitespace character closing them, a Windows pair counting as one. */
export const ENDS_WITH_ESCAPE = /(?<!\\)(?:\\\\)*\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\da-f\n\r\f])$/iu

/** `import`, any case. */
export const IMPORT_AT_RULE = /^import$/iu

/** A break closing a `//` comment where a form feed is the comment's text, which is Less's reading: a line feed or a carriage return, bare or in front of one. Wider than {@link LINE_BREAK}, since Less rewrites a bare carriage return to a line feed before parsing and Sass reads one as a newline; narrower than {@link INLINE_COMMENT_BREAK_OR_FORM_FEED}, which is Sass's. The reading of a syntax that has said nothing, since it is the one standing here before the syntaxes were told apart. */
export const INLINE_COMMENT_BREAK = /[\n\r]/u

/** A break closing a `//` comment where a form feed closes one too, which is Sass's reading: `postcss-scss` tokenizes a line in the character and dart-sass compiles the code behind it. Spelled as {@link CSS_LINE_BREAK} is, which asks another question of the same three characters. */
export const INLINE_COMMENT_BREAK_OR_FORM_FEED = /[\n\r\f]/u

/** The character a preprocessor's interpolation opens with in front of its `{`: Sass's `#` and Less's `@`. Spelled as {@link NAME_CHARACTER_BESIDE_IDENTIFIER} is, which asks another question of the same two characters. The third spelling of {@link EVERY_INTERPOLATION}, postcss-simple-vars' `$(…)`, closes on a parenthesis and carries no brace to ask about, and a template's braces ({@link TPL_INTERPOLATION}) are left out here as they are there: no engine reads a call behind `${p}url(`, and `@csstools/css-tokenizer` reads the address. */
export const INTERPOLATION_MARK = /[#@]/u

/** The last line as PostCSS counts lines, its break excluded, a bare carriage return being a character of the line; nothing where the text ends in a break. */
export const LAST_LINE = /[^\n]+$/u

/** A leading block comment, breaks aside, its content captured. */
export const LEADING_BLOCK_COMMENT = /^[^\S\n]*\/\*([\s\S]*?)\*\//u

/** A leading `}`, whitespace short of a break aside, as {@link LEADING_INDENT_AND_CONTENT} reads a line's indentation. */
export const LEADING_CLOSING_BRACE = /^[ \t\r\f]*\}/u

/** A leading `)`, whitespace short of a break aside, as {@link LEADING_INDENT_AND_CONTENT} reads a line's indentation. */
export const LEADING_CLOSING_PARENTHESIS = /^[ \t\r\f]*\)/u

/** A leading colon and the tokenizer whitespace behind it. */
export const LEADING_COLON_AND_WHITESPACE = /^:[ \t\n\r\f]*/u

/** The leading tokenizer whitespace; a vertical tab and a no-break space are words. The narrowing of {@link LEADING_WHITESPACE}. */
export const LEADING_CSS_WHITESPACE = /^[ \t\n\r\f]*/u

/** The leading run of tokenizer whitespace and semicolons: the head of a file in front of its first node, where every semicolon is a stray one. */
export const LEADING_CSS_WHITESPACE_AND_SEMICOLONS = /^[ \t\n\r\f;]*/u

/** The leading word, up to the first tokenizer whitespace, the complement of {@link LEADING_CSS_WHITESPACE}, for cutting a run `postcss-value-parser` read too wide. */
export const LEADING_CSS_WORD = /^[^ \t\n\r\f]*/u

/** The name of a `@charset`, in any case: the encoding declaration where css-syntax-3's fallback-encoding step reads one out of the byte stream, dead text everywhere else, and no at-rule to a reader of an at-rule's own text either way. */
export const CHARSET_AT_RULE_NAME = /^charset$/iu

/** A leading hexadecimal escape with its one closing whitespace character; a Windows pair counts as one. */
export const LEADING_HEX_ESCAPE = /^\\[\da-f]{1,6}(?:\r\n|[ \t\n\r\f])?/iu

/** A Less mixin call's important flag opening its raw, spelled as `postcss-less` reads one (a bang, whitespace, the keyword in any case), with the rest of its line. */
export const LEADING_IMPORTANT_FLAG_LINE = /^![ \t\n\r\f]*important[^\n]*/iu

/** The leading indentation, captured, and the first content character. Both are read as the tokenizer reads them: a form feed or bare carriage return is indentation, and a line whose run held one went unmeasured; a vertical tab, a no-break space or any other character `\s` spells beyond those five is content. */
export const LEADING_INDENT_AND_CONTENT = /^([ \t\r\f]*)[^ \t\n\r\f]/u

/** A leading break with nothing in front, where {@link OPENS_WITH_LINE_BREAK} says yes too often. */
export const LEADING_LINE_BREAK = /^\r?\n/u

/** A break closing a run, indentation allowed behind it, as `declaration-block-semicolon-newline-before` reads the run in front of a semicolon. */
export const TRAILING_LINE_BREAK_AND_INDENTATION = /\r?\n[ \t]*$/u

/** The leading breaks, nothing between them: what `max-empty-lines` counts from the start of a file and writes where it has no node. */
export const LEADING_LINE_BREAK_RUN = /^(?:\r?\n)+/u

/** A text opening on non-whitespace. */
export const LEADING_NON_WHITESPACE = /^\S/u

/** The leading number Less reads: a sign, digits and at most one period, no exponent. */
export const LEADING_NUMBER_WITHOUT_EXPONENT = /^[+-]?\d*\.?\d+/u

/** A leading arithmetic operator, as in `-$variable`. */
export const LEADING_OPERATOR = /^[-+*/]/u

/** Leading whitespace and a `+` or `-`, whatever follows: the preprocessor reading, where the whitespace makes a sign an operator even before a number. Sass reads a plus as an operator always, so one reading for both leaves a warning unsaid there; {@link LEADING_SPACED_SUM_OPERATOR} is the CSS reading. */
export const LEADING_SPACED_SIGN = /^[ \t\n\r\f]+[+-]/u

/** Leading whitespace and a `+` or `-` opening no number, the CSS reading: a sign belongs to a number only where a digit, or a point and a digit, follows, `-.x` refused too. No whitespace is asked for behind it, since some engines read `calc(1px +(2px))`. */
export const LEADING_SPACED_SUM_OPERATOR = /^[ \t\n\r\f]+[+-](?![\d.])/u

/** The leading spaces and tabs, the empty run included. */
export const LEADING_SPACES_AND_TABS = /^[ \t]*/u

/** The leading whitespace, the empty run included so a replacement always lands. */
export const LEADING_WHITESPACE = /^\s*/u

/** The leading whitespace and the rest, captured apart. */
export const LEADING_WHITESPACE_AND_REST = /^(\s*)([\s\S]*)$/u

/** Leading whitespace or a block comment, whichever comes first. */
export const LEADING_WHITESPACE_OR_BLOCK_COMMENT = /^(?:\s+|\/\*.*?\*\/)/su

/** The leading whitespace, where there is any. */
export const LEADING_WHITESPACE_RUN = /^\s+/u

/** The leading whitespace up to the first break, a Windows pair left whole; a vertical tab and a no-break space are words. */
export const LEADING_WHITESPACE_WITHOUT_BREAK = /^(?:[ \t\f]|\r(?!\n))*/u

/** A leading token PostCSS's tokenizer and `postcss-scss`'s read without pushing a word, a string and a comment aside: a run of whitespace, an at-word, one of the characters read as a token of their own, which are a colon, a semicolon, a square bracket and a brace, a closing parenthesis left out since it may close a token holding the name, or an escape, a word token pushed nowhere: a run of backslashes and, behind an odd run, one more character, unless that is a solidus or whitespace, with the hexadecimal digits behind it and the one space closing them; the tokenizer takes one code unit there, so a code point past the basic plane is left to be read as the word its second unit is. */
export const LEADING_WORDLESS_TOKEN = /^(?:[\t\n\f\r ]+|@[^\t\n\f\r "#'()/;[\\\]{}]*|[:;[\]{}]|(?:\\\\)+(?!\\)|(?:\\\\)*\\(?:[\da-f]+ ?|[^\t\n\f\r /\da-f\u{10000}-\u{10FFFF}])?)/iu

/** Less's `@{…}`. */
export const LESS_INTERPOLATION = /@\{.+?\}/u

/** A break as PostCSS reads one: a line feed, a carriage return optional in front. A bare carriage return or form feed is no line to PostCSS's counter, so a rule reading one reports a position the file lacks; {@link CSS_LINE_BREAK} is the grammar's. */
export const LINE_BREAK = /\r?\n/u

/** `media`, any case. */
export const MEDIA_AT_RULE = /^media$/iu

/** A character a call's name goes on through inside a word `postcss-value-parser` hands back whole while being no {@link IDENTIFIER_CODE_POINT} code point: a `#` and an `@`, behind which the tokenizer reads the letters as a hash or an at-word and the `(` behind them opens no address. A sign ends the name, and the `url(` behind it opens an address to `@csstools/css-tokenizer` and `lightningcss` alike. A closing brace ends it as well, unless it closes an interpolation the same word opens ({@link INTERPOLATION_MARK}). */
export const NAME_CHARACTER_BESIDE_IDENTIFIER = /[#@]/u

/** Anything but a space. */
export const NON_SPACE = /[^ ]/u

/** A CSS number without sign or exponent as the whole text; `aspect-ratio-notation` leaves a word carrying either alone. */
export const NUMBER_WITHOUT_SIGN_OR_EXPONENT = /^(?:\d+(?:\.\d+)?|\.\d+)$/u

/** A `{` ending a text, whitespace of the line aside: spaces, tabs, form feeds and bare carriage returns, none of which PostCSS counts a line by; the caller cuts a Windows pair's carriage return off. */
export const OPENING_BRACE_AT_END = /\{[ \t\f\r]*$/u

/** A `(` ending a text, only block comments and whitespace of the line behind it, the whitespace as {@link OPENING_BRACE_AT_END} reads it. */
export const OPENING_PARENTHESIS_AT_END = /\([ \t\f\r]*(?:\/\*(?:[^*]|\*(?!\/))*\*\/[ \t\f\r]*)*$/u

/** The head of an identifier-character run that is no identifier: a digit, a hyphen and a digit, or a lone hyphen; `--` opens one whatever follows. */
export const OPENS_NO_IDENTIFIER = /^-?\d|^-$/u

/** A leading block comment, breaks aside; a vertical tab or no-break space in front is a word. */
export const OPENS_WITH_BLOCK_COMMENT = /^(?:[ \t\f]|\r(?!\n))*\/\*/u

/** A leading `//` comment, breaks aside. */
export const OPENS_WITH_INLINE_COMMENT = /^[^\S\n]*\/\//u

/** The leading run of tokenizer whitespace down to its last break: every empty line a file opens with. Tokenizer whitespace, since a vertical tab, a no-break space or any other character `\s` spells beyond the five opens the first node's own text instead of the raw a fix writes, and the warning stood where nothing could be taken off. {@link OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE} reads the same whitespace down to its first break. */
export const OPENS_WITH_LINE_BREAK = /^[ \t\n\r\f]*\n/u

/** A break behind the leading tokenizer non-break whitespace; a vertical tab and a no-break space stop the run. It is {@link OPENS_WITH_LINE_BREAK}'s match cut at its first break, that one reading the same whitespace on to its last. */
export const OPENS_WITH_LINE_BREAK_PAST_CSS_WHITESPACE = /^(?:[ \t\f]|\r(?!\n))*\r?\n/u

/** A leading quote, whitespace aside. */
export const OPENS_WITH_QUOTE = /^\s*["']/u

/** A quotation mark or tokenizer whitespace opening the text; behind either the tokenizer of PostCSS and `postcss-less` reads no `url(`'s parentheses as one token, while `postcss-scss`'s passes over the whitespace. */
export const OPENS_WITH_QUOTE_OR_CSS_WHITESPACE = /^[\t\n\f\r "']/u

/** A leading space or tab. */
export const OPENS_WITH_SPACE_OR_TAB = /^[ \t]/u

/** A leading tag, whitespace aside. */
export const OPENS_WITH_TAG = /^\s*</u

/** Parentheses behind no `url` that the tokenizer of PostCSS, which `postcss-less` reads with, and its copy in `postcss-scss` read as code rather than as one `brackets` token, the `RE_BAD_BRACKET` both carry: a line break, a quotation mark, a `(`, a solidus or a backslash behind the `(`, tested over the text from the `(` to the first `)`. Where none stands, the one token `postcss-scss` reads behind `url`, closed by the count of parentheses, meets the one `brackets` token those parentheses make at the same `)`. */
export const PARENTHESES_READ_AS_CODE = /.[\r\n"'(/\\]/u

/** postcss-simple-vars' `$(…)`, a plugin's spelling over plain CSS, read by the core beside the preprocessors' two. */
export const PSV_INTERPOLATION = /\$\(.+?\)/u

/** A range media feature operator. */
export const RANGE_FEATURE_OPERATOR = /[<>=]/u

/** A run of semicolons. */
export const SEMICOLON_RUN = /;+/u

/** Semicolons and tokenizer whitespace only, at least one character. */
export const SEMICOLONS_OR_WHITESPACE = /^[ \t\n\r\f;]+$/u

/** Spaces and tabs only, at least one. */
export const SPACES_AND_TABS_ONLY = /^[ \t]+$/u

/** A leading block comment, spaces and tabs aside. */
export const SPACES_THEN_BLOCK_COMMENT = /^[ \t]*\/\*/u

/** A leading `//` comment, spaces and tabs aside. */
export const SPACES_THEN_INLINE_COMMENT = /^[ \t]*\/\//u

/** A character Sass reads as one of an unquoted `url()`'s own, escapes, interpolations and whitespace aside: every other ASCII one — a control, `"`, `$`, `'`, `(`, `)` — leaves the parentheses code. */
export const SASS_URL_CODE_POINT = /[!#%&*-~\u0080-\uFFFF]/u

/** Sass's `#{…}`. */
export const SCSS_INTERPOLATION = /#\{.+?\}/su

/** A space or a tab. */
export const SPACE_OR_TAB = /[ \t]/u

/** An at-word closing the text, as PostCSS's tokenizer and `postcss-scss`'s read one: a comma does not end it. */
export const AT_WORD_AT_END = /@[^\t\n\f\r "#'()/;[\\\]{}]*$/u

/** A character behind which PostCSS's tokenizer opens a new token for a letter: whitespace, a quotation mark, a parenthesis, a colon, a semicolon, a square bracket, a brace. Unlike {@link TOKENIZER_WORD_END}, `@` and a backslash are not among them, since a letter behind either joins their word. */
export const TOKENIZER_TOKEN_END = /[\t\n\f\r "'():;[\]{}]/u

/** A character PostCSS's tokenizer ends a word on, less `!` and `#`, which open a word of their own the letters then join, and less the solidus of a `/*`, which ends one only in front of a star and is a comment's opening to ask a comment scan about. The whole set is {@link POSTCSS_WORD_END}. */
export const TOKENIZER_WORD_END = /[\t\n\f\r "'():;@[\\\]{}]/u

/** Every character PostCSS's tokenizer ends a word on, its `RE_WORD_END`: the narrowing {@link TOKENIZER_WORD_END} leaves out `!`, `#` and the solidus in front of a star, which this one holds. A word's first character is its own whatever it is, so a search starts behind it. */
export const POSTCSS_WORD_END = /[\t\n\f\r !"#'():;@[\\\]{}]|\/(?=\*)/u

/** Every character `postcss-scss`'s tokenizer ends a word on, its `RE_WORD_END`: {@link POSTCSS_WORD_END} and a comma, which it reads as a token of its own outside an at-word. */
export const SCSS_WORD_END = /[,\t\n\f\r !"#'():;@[\\\]{}]|\/(?=\*)/u

/** A template's `{…}`. */
export const TPL_INTERPOLATION = /\{.+?\}/su

/** The run of backslashes a text ends on. */
export const TRAILING_BACKSLASHES = /\\*$/u

/** The trailing whitespace as the tokenizer reads it; the narrowing of {@link TRAILING_WHITESPACE}. */
/** A run of `}` at the end of a text, with only whitespace, commas, semicolons, closing parentheses or brackets behind them: a brace closed at a line's end lowers the lines behind it, as one opened at a line's end raises them. */
export const TRAILING_CLOSING_BRACE = /\}+(?:[ \t\f\r,;)\]]*)$/u

export const TRAILING_CSS_WHITESPACE = /[ \t\n\r\f]*$/u

/** A semicolon ending a text. */
export const TRAILING_SEMICOLON = /;$/u

/** The escape PostCSS's stringifier prints for a `<` opening `<!--`, `<style` or `</style` (`escapeHTMLInCSS`), read at a text's start. */
export const LEADING_ESCAPED_LESS_THAN = /^\\3c /u

/** A trailing hexadecimal escape, its closing whitespace aside, which `postcss-value-parser` returns as a divider. */
export const TRAILING_HEX_ESCAPE = /\\[\da-f]{1,6}$/iu

/** A trailing run of hexadecimal digits standing past six behind a backslash: the grammar reads an escape of six out of them and the seventh as a name character of its own, so the escape is closed by its digits and the whitespace behind them is a run and not the escape's terminator. */
export const TRAILING_HEX_ESCAPE_PAST_SIX_DIGITS = /\\[\da-f]{7,}$/iu

/** The same digits anywhere in a text, which a whole stylesheet is read with to tell whether it holds a run of that shape at all. */
export const HEX_ESCAPE_PAST_SIX_DIGITS = /\\[\da-f]{7,}/iu

/** The break a text ends in: against `a\r\n` the line feed alone, answering whether and never which. */
export const TRAILING_LINE_BREAK = /\n$/u

/** The trailing spaces, the empty run included. */
export const TRAILING_SPACES = / *$/u

/** The trailing spaces and tabs, where there are any. */
export const TRAILING_SPACES_AND_TABS = /[ \t]+$/u

/** The trailing whitespace, the empty run included, so a replacement always lands. */
export const TRAILING_WHITESPACE = /\s*$/u

/** The trailing whitespace, where there is any; a search answers -1 otherwise. */
export const TRAILING_WHITESPACE_RUN = /\s+$/u

/** The trailing whitespace down to the last break, a Windows pair left whole; a bare carriage return and a form feed go with it, a vertical tab and a no-break space are words. The twin of {@link LEADING_WHITESPACE_WITHOUT_BREAK}. */
export const TRAILING_WHITESPACE_WITHOUT_BREAK = /(?:[ \t\f]|\r(?!\n))+$/u

/** A character `postcss-value-parser` ends a word on outside `calc()`: a code point up to the space, a quotation mark, a parenthesis, a comma, a solidus, a colon. Spelled as what it is not, since a control character in a class is refused. */
export const VALUE_PARSER_WORD_END = /[^!#-&*+\-.\d;-\uFFFF]/u

/** A leading vendor prefix, any case. */
export const VENDOR_PREFIX = /^-[a-z]+-/iu

/** One whitespace character. */
export const WHITESPACE = /\s/u

/** Tokenizer whitespace only, at least one character. */
export const WHITESPACE_ONLY = /^[ \t\n\r\f]+$/u

/** Tokenizer whitespace or nothing; a vertical tab or no-break space is a word. */
export const WHITESPACE_OR_NOTHING = /^[ \t\n\r\f]*$/u

/** A leading block comment, whitespace in front of it or none. */
export const WHITESPACE_THEN_BLOCK_COMMENT = /^\s*\/\*/u

/** A `//` comment behind some leading whitespace. */
export const WHITESPACE_THEN_INLINE_COMMENT = /^\s+\/\//u

/** The leading whitespace short of a break, where content or the end follows directly; nothing where the first break precedes the content. Tokenizer whitespace, as {@link EVERY_LINE_BREAK_AND_INDENT} is. */
export const WHITESPACE_WITHOUT_BREAK_BEFORE_CONTENT = /^(?:[ \t\f]|\r(?!\n))*(?=\S|$)/u

/** A whole run of whitespace holding no break, or nothing: what stands in front of an end-of-line comment. The whole-run twin of {@link LEADING_WHITESPACE_WITHOUT_BREAK}. */
export const WHITESPACE_WITHOUT_BREAK_ONLY = /^(?:[ \t\f]|\r(?!\n))*$/u

/** A comment closing a disabled range, its rule list captured; Stylelint trims a comment's text, and a description stands behind a `--` a space parts from the list. */
export const ENABLE_COMMAND = /^stylelint-enable(?:\s+(?!--)(.*?))?(?:\s+--(?:\s.*)?)?$/su

/** A comment disabling one line, its own or the next. */
export const LINE_DISABLE_COMMAND = /^stylelint-disable-(?:next-)?line\b/u

/** Every character but a semicolon. */
export const EVERY_CHARACTER_BUT_A_SEMICOLON = /[^;]/gu

/** A space, a tab or a carriage return: a character of a line's trailing run in front of a break, a bare carriage return being a whitespace character of the line. */
export const SPACE_TAB_OR_CARRIAGE_RETURN = /[ \t\r]/u

/** The trailing spaces, tabs and marks of a text where a neighbor takes stray semicolons out, the marks standing for them: a line's trailing run at the end of the text. */
export const TRAILING_SPACES_TABS_AND_TAKEN_MARKS = /[ \t\0]+$/u

/** The trailing spaces, tabs, bare carriage returns and marks of a text where a neighbor takes stray semicolons out, the marks standing for them: a line's trailing run in front of a break, a bare carriage return being a whitespace character of the line. */
export const TRAILING_SPACES_TABS_CARRIAGE_RETURNS_AND_TAKEN_MARKS = /[ \t\r\0]+$/u

/** A character a semicolon behind it closes nothing of: whitespace, a brace or another semicolon. */
export const CLOSES_NOTHING_IN_FRONT = /[\s{};]/u

/** A parenthesis or a square bracket, tested against one character: what opens or closes a group the parser holds, or parentheses the tokenizer takes as one token. */
export const PARENTHESIS_OR_SQUARE_BRACKET = /^[()[\]]$/u

/** A semicolon or a brace, tested against one character: outside every group one cuts the text into nodes. */
export const SEMICOLON_OR_BRACE = /^[;{}]$/u

/** A quotation mark or a solidus, tested against one character: what opens a string or a comment where the tokenizer reads a token there. */
export const QUOTE_OR_SOLIDUS = /^["'/]$/u

/** Every comma. */
export const EVERY_COMMA = /,/gu

/** A selector carrying an empty pseudo-class argument whose whitespace the parser now keeps but used to drop, so the rule skips it rather than warning. */
export const UNSTABLE_PSEUDO_ARGUMENT = /\(\s+\)|\(\s+,|,\s+\)|,\s+,|\)\s+,\s+,|\([^)]*,,[^)]*\)/u
