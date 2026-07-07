import JSZip from 'jszip'

export interface ZipProcessResult {
  txtContent: string | null
  txtFilename: string | null
  mediaMap: Map<string, string>    // filename → object URL
  allFilenames: string[]
  error: string | null
}

const TEXT_EXTENSIONS = /\.(txt)$/i
const MEDIA_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|heic|heif|mp4|mov|avi|mkv|3gp|webm|mp3|ogg|opus|aac|m4a|wav|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z|csv|vcf)$/i

export async function processZipFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<ZipProcessResult> {
  const mediaMap = new Map<string, string>()
  const allFilenames: string[] = []

  try {
    const zip = await JSZip.loadAsync(file)
    const entries = Object.entries(zip.files)
    let txtContent: string | null = null
    let txtFilename: string | null = null

    // First pass: find the .txt file (ignore macOS __MACOSX entries)
    const txtEntries = entries.filter(
      ([name, entry]) =>
        !entry.dir &&
        !name.startsWith('__MACOSX') &&
        TEXT_EXTENSIONS.test(name.split('/').pop() ?? '')
    )

    // Media entries
    const mediaEntries = entries.filter(
      ([name, entry]) =>
        !entry.dir &&
        !name.startsWith('__MACOSX') &&
        MEDIA_EXTENSIONS.test(name.split('/').pop() ?? '')
    )

    const total = txtEntries.length + mediaEntries.length
    let done = 0

    // Extract txt file
    for (const [name, entry] of txtEntries) {
      const content = await entry.async('string')
      // Pick the largest .txt if multiple (most likely the chat log)
      if (txtContent === null || content.length > txtContent.length) {
        txtContent = content
        txtFilename = name.split('/').pop() ?? name
      }
      done++
      onProgress?.(Math.round((done / total) * 60))
    }

    // Extract media files
    for (const [name, entry] of mediaEntries) {
      const basename = name.split('/').pop() ?? name
      allFilenames.push(basename)
      try {
        const blob = await entry.async('blob')
        const url = URL.createObjectURL(blob)
        mediaMap.set(basename, url)
      } catch {
        // Skip corrupted files
      }
      done++
      onProgress?.(Math.round((done / total) * 60))
    }

    onProgress?.(60)

    return { txtContent, txtFilename, mediaMap, allFilenames, error: null }
  } catch (err) {
    return {
      txtContent: null,
      txtFilename: null,
      mediaMap,
      allFilenames,
      error: err instanceof Error ? err.message : 'Error al leer el archivo ZIP',
    }
  }
}

/** Process a plain .txt file directly */
export async function processTxtFile(file: File): Promise<{
  txtContent: string
  error: string | null
}> {
  try {
    const txtContent = await file.text()
    return { txtContent, error: null }
  } catch (err) {
    return {
      txtContent: '',
      error: err instanceof Error ? err.message : 'Error al leer el archivo de texto',
    }
  }
}

/** Revoke all object URLs created from a media map to free memory */
export function revokeMediaMap(mediaMap: Map<string, string>): void {
  for (const url of mediaMap.values()) {
    URL.revokeObjectURL(url)
  }
}
