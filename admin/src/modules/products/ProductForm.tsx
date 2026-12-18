import { useId, useState, type ReactNode, type SubmitEvent } from 'react'
import { parsePln, parseStock, toPlnText } from '@/shared/lib/numbers'
import { PRODUCT_CATEGORIES, type NewProduct, type Product } from './products'
import styles from './ProductForm.module.css'

type ProductFormProps = {
  // Without a product: an empty form for a new one
  product?: Product
  submitLabel: string
  isPending: boolean
  serverError?: string
  onSubmit: (values: NewProduct) => void
}

type Errors = Partial<Record<keyof NewProduct, string>>

// The same rules as CreateProductDto and UpdateProductDto in the backend.
// Checked here to show mistakes next to the fields; the server checks again.
function validate(form: FormData): { values?: NewProduct; errors: Errors } {
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const errors: Errors = {}

  const name = text('name')
  if (!name) errors.name = 'Enter a name'
  else if (name.length > 200) errors.name = 'Use at most 200 characters'

  const brand = text('brand')
  if (!brand) errors.brand = 'Enter a brand'
  else if (brand.length > 50) errors.brand = 'Use at most 50 characters'

  // find() gives back one of the allowed categories (or undefined), so
  // TypeScript knows the value is a valid category, not just any text
  const category = PRODUCT_CATEGORIES.find((item) => item === text('category'))
  if (!category) errors.category = 'Choose a category'

  const description = text('description')
  if (description.length > 2000) errors.description = 'Use at most 2000 characters'

  const price = parsePln(text('price'))
  if (price === undefined) errors.price = 'Enter a price like 1499.99'
  else if (price > 100_000_000) errors.price = 'That price looks too high'

  const stock = parseStock(text('stock'))
  if (stock === undefined) errors.stock = 'Enter a whole number, 0 or more'
  else if (stock > 100_000) errors.stock = 'Use at most 100000'

  if (Object.keys(errors).length > 0) return { errors }
  return {
    values: { name, brand, category: category!, description, price: price!, stock: stock! },
    errors,
  }
}

// One form for adding and editing a product. When editing, brand and
// category are shown but can't be changed (the API doesn't change them).
export function ProductForm({
  product,
  submitLabel,
  isPending,
  serverError,
  onSubmit,
}: ProductFormProps) {
  const [errors, setErrors] = useState<Errors>({})

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = validate(new FormData(event.currentTarget))
    setErrors(result.errors)
    if (result.values) onSubmit(result.values)
  }

  return (
    // noValidate: our own messages next to the fields, not browser popups
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Field label="Name" error={errors.name} wide>
        {(props) => <input {...props} name="name" defaultValue={product?.name} maxLength={200} />}
      </Field>

      <Field
        label="Brand"
        error={errors.brand}
        hint={product ? "Can't be changed after the product is added" : undefined}
      >
        {(props) => (
          <input
            {...props}
            name="brand"
            defaultValue={product?.brand}
            maxLength={50}
            readOnly={Boolean(product)}
          />
        )}
      </Field>

      <Field
        label="Category"
        error={errors.category}
        hint={product ? "Can't be changed after the product is added" : undefined}
      >
        {(props) => (
          <select
            {...props}
            name="category"
            defaultValue={product?.category ?? ''}
            disabled={Boolean(product)}
          >
            <option value="" disabled>
              Choose…
            </option>
            {PRODUCT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        )}
      </Field>
      {/* A disabled select isn't sent with the form, so send its value like this */}
      {product && <input type="hidden" name="category" value={product.category} />}

      <Field label="Price (PLN)" error={errors.price}>
        {(props) => (
          <input
            {...props}
            name="price"
            inputMode="decimal"
            placeholder="1499.99"
            defaultValue={product ? toPlnText(product.price) : ''}
          />
        )}
      </Field>

      <Field label="Stock" error={errors.stock}>
        {(props) => (
          <input
            {...props}
            name="stock"
            inputMode="numeric"
            defaultValue={product ? String(product.stock) : '0'}
          />
        )}
      </Field>

      <Field label="Description" error={errors.description} wide>
        {(props) => (
          <textarea
            {...props}
            name="description"
            rows={5}
            maxLength={2000}
            defaultValue={product?.description}
          />
        )}
      </Field>

      <div className={styles.actions}>
        {serverError && (
          <p className="error" role="alert">
            {serverError}
          </p>
        )}
        <button className="button button-primary" type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

type FieldProps = {
  label: string
  error?: string
  hint?: string
  wide?: boolean
  // The input itself, given its id and accessibility attributes
  children: (props: {
    id: string
    className: string
    'aria-invalid'?: true
    'aria-describedby'?: string
  }) => ReactNode
}

// A label, the input, and a hint or error message under it
function Field({ label, error, hint, wide, children }: FieldProps) {
  const id = useId()
  const noteId = `${id}-note`
  const note = error ?? hint

  return (
    <div className={`${styles.field} ${wide ? styles.wide : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        className: styles.input,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? noteId : undefined,
      })}
      {note && (
        <p id={noteId} className={error ? `error ${styles.note}` : styles.note}>
          {note}
        </p>
      )}
    </div>
  )
}
