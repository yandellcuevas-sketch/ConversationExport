import React from 'react'
import type { DaySeparatorItem, YearSeparatorItem, SilenceSeparatorItem } from '../../types'

export const DaySeparator: React.FC<{ item: DaySeparatorItem }> = ({ item }) => (
  <div className="day-separator" role="separator" aria-label={`Mensajes del ${item.label}`}>
    <div className="day-separator-label">{item.label}</div>
  </div>
)

export const YearSeparator: React.FC<{ item: YearSeparatorItem }> = ({ item }) => (
  <div className="year-separator" role="separator" aria-label={`Año ${item.label}`}>
    <div className="year-separator-line" />
    <div className="year-separator-label">{item.label}</div>
    <div className="year-separator-line" />
  </div>
)

export const SilenceSeparator: React.FC<{ item: SilenceSeparatorItem }> = ({ item }) => (
  <div className="silence-separator" role="separator" aria-label={item.durationLabel}>
    <div className="silence-label">⏸ {item.durationLabel}</div>
  </div>
)
