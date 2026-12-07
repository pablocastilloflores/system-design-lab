Un archivo por lección v2 (`<lesson-id>.ts`) con sus términos nuevos:

```ts
import type { GlossaryExtension } from '../glossary'
const ext: GlossaryExtension = {
  entries: { Saga: { term: 'Saga', simple: '…' } },
  aliases: { sagas: 'Saga' },
}
export default ext
```

`glossary.ts` los fusiona automáticamente. Una clave repetida hace fallar los tests.
