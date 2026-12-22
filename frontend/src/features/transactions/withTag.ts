/** The tags plus the one typed, unless it is empty or already there in another case. */
export function withTag(tags: string[], text: string) {
  const name = text.trim();
  const known = tags.some((tag) => tag.toLowerCase() === name.toLowerCase());
  return name === "" || known ? tags : [...tags, name];
}
