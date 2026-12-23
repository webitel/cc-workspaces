import { describe, expect, it } from 'vitest';
import { findCallDestination, parseCallLink } from '../call_link';

describe('parseCallLink', () => {
	it.each([
		[
			'wtel:100',
			'100',
		],
		[
			'wtel://100',
			'100',
		],
		[
			'wtel://100/',
			'100',
		],
		[
			'WTEL:+380441234567',
			'+380441234567',
		],
		[
			'wtel:(044)123-45-67',
			'0441234567',
		],
		[
			'wtel:*100#',
			'*100#',
		],
	])('reads the number from %s', (link, destination) => {
		expect(parseCallLink(link)).toBe(destination);
	});

	it.each([
		'wtel:test;x=1',
		'wtel:100@example.test',
		'wtel:100?x=1',
		'wtel:100 answer',
		'wtel:%2B380441234567',
		'wtel:100\n',
		'wtel:',
		'wtel:---',
		`wtel:${'1'.repeat(129)}`,
		'tel:100',
		'100',
		'--no-sandbox',
	])('does not read a number from %j', (link) => {
		expect(parseCallLink(link)).toBeNull();
	});
});

describe('findCallDestination', () => {
	it('skips switches before the link', () => {
		expect(
			findCallDestination([
				'--allow-file-access-from-files',
				'wtel:100',
			]),
		).toBe('100');
	});

	it('returns nothing when the app is started without a link', () => {
		expect(findCallDestination([])).toBeNull();
		expect(
			findCallDestination([
				'.',
				'--relaunch',
			]),
		).toBeNull();
	});
});
