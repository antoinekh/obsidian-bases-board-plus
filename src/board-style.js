import { DEFAULT_LATE_BACKGROUND, DEFAULT_SOON_BACKGROUND, NATIVE_SPACING } from './settings.js';

// styles.css tints the text color for an unset background, which fits light and dark themes.
const chosen = (color, fallback) => (color === fallback ? null : color);
// The classes and CSS variables that style a whole board from the settings.
export function boardStyle(settings) {
  return {
    // At the native spacing the native rule stays, so a theme that changes it still applies.
    classes: { 'bkt-hide-labels': settings.hideLabels, 'bkt-spacing': settings.cardPadding !== NATIVE_SPACING || settings.cardGap !== NATIVE_SPACING,
      'bkt-date-backgrounds': settings.dateBackgrounds },
    variables: { '--bkt-card-padding': `${settings.cardPadding}px`, '--bkt-card-gap': `${settings.cardGap}px`, '--bkt-date-late': settings.lateColor, '--bkt-date-soon': settings.soonColor,
      '--bkt-date-late-background': chosen(settings.lateBackground, DEFAULT_LATE_BACKGROUND), '--bkt-date-soon-background': chosen(settings.soonBackground, DEFAULT_SOON_BACKGROUND) },
  };
}
// Native Kanban measures its sample card inside the container, so the style also gives the right card height.
export function applyBoardStyle(el, style, active) {
  for (const [name, on] of Object.entries(style.classes)) el.classList.toggle(name, active && on);
  for (const [name, value] of Object.entries(style.variables)) {
    if (active && value !== null) el.style.setProperty(name, value);
    else el.style.removeProperty(name);
  }
}
