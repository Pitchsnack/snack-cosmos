/* eslint-disable @typescript-eslint/no-explicit-any -- internal service query adapter */
/** Bounded IN lists and complete pages, including projects with a cap below 1,000. */
export async function readListBatches(
  ids: string[],
  query: (ids: string[]) => any,
  errorMessage: string,
  order = "id",
): Promise<any[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  const out: any[] = [];
  for (let i = 0; i < unique.length; i += 100) {
    const batch = unique.slice(i, i + 100);
    for (let offset = 0; ; ) {
      let page = query(batch);
      for (const column of order.split(",")) page = page.order(column);
      const { data, error, count } = await page.range(offset, offset + 999);
      if (error) throw new Error(errorMessage);
      if (!data?.length) break;
      out.push(...data);
      offset += data.length;
      if (typeof count === "number" && offset >= count) break;
    }
  }
  return out;
}
