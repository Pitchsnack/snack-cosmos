/** Sign original private logos in one storage request; never create stored copies. */
export async function signPipelineLogos(bucket: any, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(path => !!path && !/^https?:\/\//.test(path)))];
  if (!unique.length) return {};
  const { data } = await bucket.createSignedUrls(unique, 3600);
  const logos: Record<string, string> = {};
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) logos[row.path] = row.signedUrl;
  }
  return logos;
}

/** External URLs already work; storage paths must always be signed. */
export function pipelineLogoUrl(path: string | null | undefined, signed: Record<string, string>): string | null {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : signed[path] ?? null;
}
