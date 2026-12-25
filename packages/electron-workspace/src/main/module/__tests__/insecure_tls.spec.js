import { describe, expect, it, vi } from 'vitest';

import {
	applyInsecureTlsSwitches,
	isInsecureTlsChanged,
} from '../insecure_tls';

const VALUES_KEEPING_VERIFICATION = [
	'false',
	'true',
	1,
	0,
	null,
	undefined,
	false,
];

describe('applyInsecureTlsSwitches', () => {
	it.each(
		VALUES_KEEPING_VERIFICATION,
	)('leaves TLS verification on for %j', (insecure) => {
		const commandLine = {
			appendSwitch: vi.fn(),
		};

		applyInsecureTlsSwitches(
			{
				insecure,
			},
			commandLine,
		);

		expect(commandLine.appendSwitch).not.toHaveBeenCalled();
	});

	it('leaves TLS verification on without the insecure key', () => {
		const commandLine = {
			appendSwitch: vi.fn(),
		};

		applyInsecureTlsSwitches({}, commandLine);

		expect(commandLine.appendSwitch).not.toHaveBeenCalled();
	});

	it('restores the old behaviour when insecure is set', () => {
		const commandLine = {
			appendSwitch: vi.fn(),
		};

		applyInsecureTlsSwitches(
			{
				insecure: true,
			},
			commandLine,
		);

		expect(commandLine.appendSwitch).toHaveBeenCalledWith(
			'ignore-certificate-errors',
			'true',
		);
		expect(commandLine.appendSwitch).toHaveBeenCalledWith(
			'allow-insecure-localhost',
			'true',
		);
	});
});

describe('isInsecureTlsChanged', () => {
	const on = {
		insecure: true,
	};

	it.each(
		VALUES_KEEPING_VERIFICATION,
	)('reports a change between %j and true both ways', (insecure) => {
		const off = {
			insecure,
		};

		expect(isInsecureTlsChanged(off, on)).toBe(true);
		expect(isInsecureTlsChanged(on, off)).toBe(true);
	});

	it.each(
		VALUES_KEEPING_VERIFICATION,
	)('reports no change between a missing key and %j', (insecure) => {
		expect(
			isInsecureTlsChanged(
				{},
				{
					insecure,
				},
			),
		).toBe(false);
	});

	it('reports no change when insecure stays true', () => {
		expect(isInsecureTlsChanged(on, on)).toBe(false);
	});
});
