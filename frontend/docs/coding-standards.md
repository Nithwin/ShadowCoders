# Coding Standards

These rules apply to everything under `src/`.

## Documentation

Every exported function, React component, hook, class, and non-trivial exported
constant gets a TSDoc block. The block explains **why the function exists and how
to use it**, not what each line does.

### Functions and hooks

```ts
/**
 * Persists the current answer and returns the normalized payload expected by
 * the API.
 *
 * @param answer - Raw answer value from the form.
 * @param questionType - Question type used to choose the serializer.
 * @returns The payload sent to the answer endpoint.
 */
export function formatAnswer(answer: unknown, questionType: QuestionType) {
  // ...
}
```

- Document every parameter with `@param`.
- Document the result with `@returns` when the function returns a value.
- Document thrown errors with `@throws` when callers must handle them.
- Keep the description to one or two sentences unless the behavior is subtle.

### React components

```tsx
/**
 * Renders the coding workspace: editor, test runner, and result panel.
 *
 * @param props - Component props.
 * @param props.questionId - Identifier of the question being answered.
 * @param props.onChange - Called whenever the answer changes.
 * @returns The coding question UI.
 */
export default function CodingQuestion(props: CodingQuestionProps) {
  // ...
}
```

Props interfaces and other exported types get a short doc block describing
their purpose. Individual members only need a comment when the name is not
self-explanatory.

### Non-obvious logic

Keep a comment only when it explains something a reader cannot get from the
code:

- a browser or framework workaround
- a security decision
- an external API constraint
- a non-obvious ordering or concurrency requirement
- a `TODO`/`FIXME`/`HACK` that names the reason

Remove everything else:

- section banners such as `// ---------- Helpers ----------`
- comments that restate the next line (`// set loading to true`)
- commented-out code
- commented-out imports
- decorative separators

Never remove `eslint-disable`, `@ts-expect-error`, or other tool directives.

## Component extraction

Extract a component or hook when any of these is true:

- the same JSX block is used in two or more places
- a file passes roughly 400 lines and contains more than one clear UI region
- a component mixes data fetching, state machines, and rendering in a way that
  makes either half hard to read

Extraction rules:

- Keep feature-specific pieces inside the feature, for example
  `src/features/admin/components/exam/`.
- Only promote to `src/components` when at least two features use it.
- Do not introduce barrel files; import the concrete file.
- Preserve behavior exactly. Update every import when a symbol moves.
- Do not rename public exports unless the rename is part of the task.

## Formatting and checks

- Prettier owns whitespace, quotes, and line breaks.
- ESLint owns correctness, naming, imports, and architecture.
- Run `npm run format`, `npm run typecheck`, and `npm run lint` before finishing.
- A change is not complete until `npm run build` succeeds.
