import React from 'react'
import type { ParsedMessage } from '../../types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface MediaMarkerProps {
  message: ParsedMessage
}

const TYPE_META: Record<string, { icon: string; label: string }> = {
  image: { icon: '🖼️', label: 'Imagen no disponible en esta exportación' },
  video: { icon: '🎥', label: 'Video no disponible en esta exportación' },
  audio: { icon: '🎵', label: 'Audio no disponible en esta exportación' },
  voice_note: { icon: '🎤', label: 'Nota de voz no disponible' },
  sticker: { icon: '🎭', label: 'Sticker no disponible en esta exportación' },
  gif: { icon: '🎞️', label: 'GIF no disponible en esta exportación' },
  document: { icon: '📄', label: 'Documento no disponible en esta exportación' },
  location: { icon: '📍', label: 'Ubicación compartida' },
  contact: { icon: '👤', label: 'Contacto compartido' },
}

export const MediaMarker: React.FC<MediaMarkerProps> = ({ message }) => {
  const meta = TYPE_META[message.type] ?? { icon: '📎', label: 'Archivo no disponible en esta exportación' }
  const duration = message.mediaDuration ? ` · ${message.mediaDuration}` : ''
  const filename = message.mediaFilename ? ` (${message.mediaFilename})` : ''

  return (
    <div className="media-marker" aria-label={meta.label}>
      <span className="media-marker-icon" role="img" aria-hidden>{meta.icon}</span>
      <span>{meta.label}{duration}{filename}</span>
    </div>
  )
}
