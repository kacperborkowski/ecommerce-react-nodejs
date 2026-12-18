import type { components, operations } from './schema'

// Types of the API, made from backend/openapi.json by `npm run api:types`
// (schema.d.ts is generated, don't edit it). If the backend changes a field,
// regenerating schema.d.ts makes TypeScript point at every place to fix.

// Data structures of the API: Schemas['Product'], Schemas['Order'], ...
export type Schemas = components['schemas']

// Query string parameters of an endpoint, by its operation name, e.g.
// QueryOf<'Products_findAll'> for GET /api/products
export type QueryOf<Operation extends keyof operations> = NonNullable<
  operations[Operation]['parameters']['query']
>

// For lists that are needed at runtime, e.g. the categories to show in the
// filters panel. Types disappear when the code runs, so the list is written
// by hand, and this checks it against the type from the API:
//   allValues<ProductCategory>()(['smartphones', 'laptops', ...])
// doesn't compile if a value is misspelled, or if the backend adds a value
// that's missing from the list.
export function allValues<T>() {
  return <const List extends readonly T[]>(
    list: List & ([Exclude<T, List[number]>] extends [never] ? unknown : 'missing values'),
  ): List => list
}
