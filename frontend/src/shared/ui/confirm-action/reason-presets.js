export function applyReasonPreset(current, preset, presets = []) {
  const text = (current || '').trim()
  if (!text || presets.includes(text)) return preset
  if (text.includes(preset)) return text
  return `${text}; ${preset}`
}
