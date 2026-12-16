import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { AddToCartButton } from '@/modules/cart/components/AddToCartButton'
import { getProduct } from '@/modules/catalog/api/catalog.server'
import type { Product } from '@/modules/catalog/types'
import { ProductDetails } from '@/modules/product/components/ProductDetails'
import styles from './page.module.css'

// Title and description for the tab, search results and link previews
export async function generateMetadata({
  params,
}: PageProps<'/product/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const product = await getProduct(slug).catch(() => null)

  if (!product) {
    return { title: 'Product not found' }
  }
  return {
    title: product.name,
    description: product.description,
    openGraph: product.imageUrl ? { images: [product.imageUrl] } : undefined,
  }
}

export default function ProductPage({ params }: PageProps<'/product/[slug]'>) {
  return (
    <div className={`container ${styles.page}`}>
      <Suspense fallback={<p className={styles.status}>Loading product…</p>}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  )
}

async function ProductContent({ params }: Pick<PageProps<'/product/[slug]'>, 'params'>) {
  const { slug } = await params
  // The same request as in generateMetadata: React's cache() sends it only once
  const product = await getProduct(slug).catch(() => undefined)

  if (product === undefined) {
    return (
      <p className={styles.status} role="alert">
        Could not load the product. Please try again later.
      </p>
    )
  }

  // Shows not-found.tsx from this folder
  if (product === null) {
    notFound()
  }

  return (
    <>
      <ProductJsonLd product={product} />
      <ProductDetails
        product={product}
        actions={<AddToCartButton productId={product.id} stock={product.stock} />}
      />
    </>
  )
}

// Structured data for search engines (schema.org): name, price, availability.
// Google can show it in results, e.g. "PLN 2,499.00 · In stock".
function ProductJsonLd({ product }: { product: Product }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    brand: { '@type': 'Brand', name: product.brand },
    image: product.imageUrl ?? undefined,
    offers: {
      '@type': 'Offer',
      price: (product.price / 100).toFixed(2),
      priceCurrency: 'PLN',
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  }

  return (
    <script
      type="application/ld+json"
      // Names and descriptions can be edited in the admin panel. Escaping "<"
      // stops text like "</script><script>…" from breaking out of this tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
