import { describe, expect, it } from 'vitest';

import { isCallAction } from '../call_actions';

describe('isCallAction', () => {
	it.each([
		'answer',
		'reject',
		'hold',
		'mute',
	])('accepts %s', (action) => {
		expect(isCallAction(action)).toBe(true);
	});

	it.each([
		'transfer',
		'',
		undefined,
		null,
		{
			action: 'answer',
		},
		[
			'answer',
		],
	])('rejects %o', (action) => {
		expect(isCallAction(action)).toBe(false);
	});
});
