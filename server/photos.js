import sharp from 'sharp'
import { ApiError } from './errors.js'

const maxBytes = 2 * 1024 * 1024

// Accept browser data URLs. Save only a resized, re-encoded JPEG, never
// the original file or its metadata (for example, phone GPS coordinates).
export async function preparePhoto(dataURL) {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataURL)
  if (!match) throw new ApiError(400, 'Choose a JPEG, PNG or WebP photo.')
  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length > maxBytes) throw new ApiError(400, 'Choose a photo up to 2 MiB.')
  try {
    const image = sharp(buffer, { limitInputPixels: 32_000_000 })
    const { format, pages } = await image.metadata()
    if (format !== match[1] || pages > 1) throw new Error()
    return await image.rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer()
  } catch {
    throw new ApiError(400, 'Use a valid still image up to 32 megapixels.')
  }
}
