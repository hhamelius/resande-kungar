/**
 * Which rulers are shown after a click on a ruler, as in the prototype:
 * a plain click shows only that ruler, or everyone again if it was already shown alone;
 * a click with Shift (or Ctrl/Cmd) adds or removes the ruler.
 */
export function rulersAfterClick(
  current: ReadonlySet<string>,
  clickedId: string,
  addOrRemove: boolean,
  allIds: readonly string[],
): Set<string> {
  if (addOrRemove) {
    const next = new Set(current);
    if (next.has(clickedId)) next.delete(clickedId);
    else next.add(clickedId);
    return next;
  }
  const shownAlone = current.size === 1 && current.has(clickedId);
  return new Set(shownAlone ? allIds : [clickedId]);
}

/**
 * Which rulers are shown after a click on a dynasty:
 * a plain click shows only that dynasty's rulers;
 * a click with Shift (or Ctrl/Cmd) adds the dynasty, or removes it if all its rulers are already shown.
 */
export function rulersAfterDynastyClick(
  current: ReadonlySet<string>,
  dynastyRulerIds: readonly string[],
  addOrRemove: boolean,
): Set<string> {
  if (!addOrRemove) return new Set(dynastyRulerIds);
  const next = new Set(current);
  const allShown = dynastyRulerIds.every((id) => current.has(id));
  for (const id of dynastyRulerIds) {
    if (allShown) next.delete(id);
    else next.add(id);
  }
  return next;
}
