# media-feature-parentheses-space-inside

Require a single space or disallow whitespace on the inside of the parentheses within media features.

```css
@media ( max-width: 300px ) {}
/**    ↑                  ↑
 * The space inside these two parentheses */
```

The [`fix` option](https://stylelint.io/user-guide/options#fix) can automatically fix all of the problems reported by this rule.

## Options

`string`: `"always"|"never"|"always-single-line"|"never-single-line"`

### `"always"`

There _must always_ be a single space inside the parentheses.

The following patterns are considered problems:

```css
@media (max-width: 300px) {}
```

```css
@media (max-width: 300px ) {}
```

The following patterns are _not_ considered problems:

```css
@media ( max-width: 300px ) {}
```

### `"never"`

There _must never_ be whitespace on the inside the parentheses.

The following patterns are considered problems:

```css
@media ( max-width: 300px ) {}
```

```css
@media ( max-width: 300px) {}
```

The following patterns are _not_ considered problems:

```css
@media (max-width: 300px) {}
```

### `"always-single-line"`

There _must always_ be a single space inside the parentheses of single-line media features.

The following patterns are considered problems:

```css
@media (max-width: 300px) {}
```

```css
@media (max-width: 300px ) {}
```

The following patterns are _not_ considered problems:

```css
@media ( max-width: 300px ) {}
```

```css
@media (
  ( width >= 768px )
  and ( width <= 1440px )
) {}
```

### `"never-single-line"`

There _must never_ be a space or a tab inside the parentheses of single-line media features.

The following patterns are considered problems:

```css
@media ( max-width: 300px ) {}
```

```css
@media ( max-width: 300px) {}
```

The following patterns are _not_ considered problems:

```css
@media (max-width: 300px) {}
```

```css
@media (
  (width >= 768px)
  and (width <= 1440px)
) {}
```
