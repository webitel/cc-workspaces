/**
 * [Claude] Node 25+ has Web Storage globals of its own, empty without
 * `--localstorage-file`, which shadow happy-dom's in tests: `localStorage` is then
 * `undefined`. Each one that does not work is replaced by a happy-dom `Storage`;
 * on Node 24 nothing changes. Imported first, before modules that read storage.
 */
for (const name of [
	'localStorage',
	'sessionStorage',
]) {
	if (typeof globalThis[name]?.getItem !== 'function') {
		Object.defineProperty(globalThis, name, {
			value: new Storage(),
			configurable: true,
			writable: true,
		});
	}
}
