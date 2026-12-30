/** Each invocation owns its pool; never share pending reads between requests. */
export async function runReportReads<T>(tasks: (() => PromiseLike<T> | T)[]): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, tasks.length) }, async () => {
      for (;;) {
        const at = next++;
        const task = tasks[at];
        if (!task) return;
        results[at] = await task();
      }
    }),
  );
  return results;
}
