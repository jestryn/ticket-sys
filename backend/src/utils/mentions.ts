export function extractMentionEmails(body: string): string[] {
  const regex = /@([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
  const seen = new Set<string>();

  let match: RegExpExecArray | null = regex.exec(body);
  while (match) {
    seen.add(match[1].toLowerCase());
    match = regex.exec(body);
  }

  return Array.from(seen);
}
