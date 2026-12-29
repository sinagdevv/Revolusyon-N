/** "Only the newest request counts": `begin()` for each request, and ask `live(token)` before using an async result. */
export function latest() { let n = 0; return { begin: () => ++n, live: (token: number) => token === n, current: () => n }; }
