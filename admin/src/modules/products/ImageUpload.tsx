import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { IMAGE_TYPES, MAX_IMAGE_SIZE, useUploadImage, type Product } from './products'
import styles from './ImageUpload.module.css'

// The product image: the current one, a preview of the chosen file, and an
// Upload button. The checks here are for quick feedback; the server checks
// the file again, by its content.
export function ImageUpload({ product }: { product: Product }) {
  const inputId = useId()
  const upload = useUploadImage()
  const [error, setError] = useState<string | null>(null)
  // The chosen file and a temporary address for it (blob:...), so it can be
  // shown before it's uploaded. The address must be released when it's no
  // longer needed, or the file stays in memory.
  const [chosen, setChosen] = useState<{ file: File; preview: string } | null>(null)
  const previewRef = useRef<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const choose = (file: File | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    const preview = file ? URL.createObjectURL(file) : null
    previewRef.current = preview
    setChosen(file && preview ? { file, preview } : null)
  }

  // Leaving the page releases the last preview too
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  const file = chosen?.file ?? null
  const preview = chosen?.preview ?? null

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null
    upload.reset()
    setError(null)
    choose(null)

    if (!chosen) return
    if (!IMAGE_TYPES.includes(chosen.type)) {
      setError('Choose a PNG, JPEG or WebP image')
      return
    }
    if (chosen.size > MAX_IMAGE_SIZE) {
      setError('The image can be at most 2 MB')
      return
    }
    choose(chosen)
  }

  const handleUpload = () => {
    if (!file) return
    upload.mutate(
      { id: product.id, file },
      {
        // The new image is now the product's (shown from the server), and the
        // picker is emptied, so it doesn't look like something is still waiting
        onSuccess: () => {
          choose(null)
          if (inputRef.current) inputRef.current.value = ''
        },
      },
    )
  }

  const shown = preview ?? product.imageUrl

  return (
    <section className={styles.section} aria-labelledby={`${inputId}-title`}>
      <h2 id={`${inputId}-title`} className={styles.title}>
        Image
      </h2>
      <div className={styles.frame}>
        {shown ? (
          <img
            className={styles.image}
            src={shown}
            alt={preview ? `Preview of the new image for ${product.name}` : product.name}
          />
        ) : (
          <span className={styles.empty}>No image</span>
        )}
      </div>

      <label className={styles.picker} htmlFor={inputId}>
        Choose an image
        {/* accept: the file picker shows these types first */}
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          onChange={handleChange}
        />
      </label>
      <p className={styles.note}>PNG, JPEG or WebP, up to 2 MB.</p>

      {file && (
        <button
          className="button button-primary"
          type="button"
          onClick={handleUpload}
          disabled={upload.isPending}
        >
          {upload.isPending ? 'Uploading…' : 'Upload image'}
        </button>
      )}

      {/* role="status": screen readers announce the result without moving focus */}
      <p role="status" className={styles.status}>
        {(error ?? upload.error?.message) && (
          <span className="error">{error ?? upload.error?.message}</span>
        )}
        {upload.isSuccess && !file && 'Image uploaded'}
      </p>
    </section>
  )
}
