import { Link, useNavigate, useParams } from 'react-router'
import { ImageUpload } from '@/modules/products/ImageUpload'
import { ProductForm } from '@/modules/products/ProductForm'
import { VisibilitySwitch } from '@/modules/products/VisibilitySwitch'
import {
  useCreateProduct,
  useEditProduct,
  useProduct,
  type NewProduct,
  type Product,
  type ProductChanges,
} from '@/modules/products/products'
import { ApiError } from '@/shared/api/client'
import styles from './ProductEditPage.module.css'

// Where the product is sold, e.g. http://localhost:5173/product/voltix-nova-13
const SHOP_URL = 'http://localhost:5173'

// /products/new
export function NewProductPage() {
  const navigate = useNavigate()
  const create = useCreateProduct()

  return (
    <>
      <title>Add product – Shop Admin</title>
      <Link to="/products" className={styles.back}>
        ‹ All products
      </Link>
      <h1 className={styles.title}>Add product</h1>
      <div className={styles.card}>
        <ProductForm
          submitLabel="Add product"
          isPending={create.isPending}
          serverError={create.error?.message}
          onSubmit={(values) =>
            create.mutate(values, {
              // Next: the image, on the product's own page
              onSuccess: (product) =>
                navigate(`/products/${product.id}`, { replace: true, state: { created: true } }),
            })
          }
        />
      </div>
    </>
  )
}

// /products/:id
export function ProductEditPage() {
  const id = Number(useParams().id)
  const { data: product, isPending, error } = useProduct(id)
  const edit = useEditProduct()

  if (isPending) {
    return <p className={styles.muted}>Loading product…</p>
  }

  if (error) {
    const notFound = error instanceof ApiError && [400, 404].includes(error.status)
    return (
      <p className="error" role="alert">
        {notFound ? 'Product not found.' : 'Could not load the product.'}{' '}
        <Link to="/products">Back to products</Link>
      </p>
    )
  }

  const handleSubmit = (values: NewProduct) => {
    // Only what really changed is sent
    const changes = changedFields(product, values)
    if (Object.keys(changes).length > 0) {
      edit.mutate({ id: product.id, changes })
    }
  }

  return (
    <>
      <title>{`${product.name} – Shop Admin`}</title>
      <Link to="/products" className={styles.back}>
        ‹ All products
      </Link>
      <header className={styles.header}>
        <h1 className={styles.title}>{product.name}</h1>
        {/* A hidden product's page in the shop is a 404, so no link then */}
        {product.isActive ? (
          <a
            className={styles.shopLink}
            href={`${SHOP_URL}/product/${product.slug}`}
            target="_blank"
            rel="noreferrer"
          >
            View in the shop ↗
          </a>
        ) : (
          <span className={styles.hiddenNote}>Hidden in the shop</span>
        )}
      </header>

      <div className={styles.layout}>
        <div className={styles.card}>
          <ProductForm
            // key: after a save, the form starts again from the saved values
            key={`${product.id}-${product.name}-${product.price}-${product.stock}-${product.description}`}
            product={product}
            submitLabel="Save changes"
            isPending={edit.isPending}
            serverError={edit.error?.message}
            onSubmit={handleSubmit}
          />
          <p role="status" className={styles.saved}>
            {edit.isSuccess && 'Changes saved'}
          </p>
        </div>
        <div className={styles.side}>
          <div className={styles.card}>
            <VisibilitySwitch product={product} />
          </div>
          <div className={styles.card}>
            <ImageUpload product={product} />
          </div>
        </div>
      </div>
    </>
  )
}

function changedFields(product: Product, values: NewProduct): ProductChanges {
  const changes: ProductChanges = {}
  if (values.name !== product.name) changes.name = values.name
  if (values.description !== product.description) changes.description = values.description
  if (values.price !== product.price) changes.price = values.price
  if (values.stock !== product.stock) changes.stock = values.stock
  return changes
}
