// Elyx passes opaque colors as hex. The app uses both rgb channels and CSS colors.
function channels(hex) {
  if (!/^#[a-f0-9]{6}$/i.test(hex)) throw new Error('Expected #rrggbb in draft palette, got ' + hex)
  return hex.match(/[0-9a-f]{2}/gi).map(pair => parseInt(pair, 16)).join(' ')
}

export function draftStyle(primary, surface, background) {
  return {
    ...(primary && {
      '--primary': channels(primary),
      '--accent': primary,
      '--accent-rgb': channels(primary).replaceAll(' ', ', '),
      '--ring': channels(primary),
    }),
    ...(surface && { '--card': channels(surface), '--bg-surface': surface }),
    ...(background && { '--background': channels(background), '--bg-base': background }),
  }
}
