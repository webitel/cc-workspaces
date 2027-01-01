import { describe, expect, it } from 'vitest';

import { assertRelativeApiPath } from '../assertRelativeApiPath';

describe('assertRelativeApiPath', () => {
	it.each([
		'dictionary/cities',
		'/contacts',
	])('allows %s', (path) => {
		expect(() => assertRelativeApiPath(path)).not.toThrow();
	});

	it.each([
		'https://example.test/contacts',
		'//example.test/contacts',
		'\\\\example.test\\contacts',
		'/\t/example.test/contacts',
	])('refuses %s', (path) => {
		expect(() => assertRelativeApiPath(path)).toThrow();
	});
});
