import { getExternalSoftphoneConfig } from '../config';

const setEnabled = (enabled) => {
	localStorage.setItem(
		'CONFIG',
		JSON.stringify({
			CLI: {
				externalSoftphone: {
					enabled,
				},
			},
		}),
	);
};

describe('getExternalSoftphoneConfig mode', () => {
	afterEach(() => {
		localStorage.removeItem('CONFIG');
	});

	it('is disabled without a config', () => {
		expect(getExternalSoftphoneConfig().mode).toBe('disabled');
	});

	it.each([
		[
			undefined,
			'disabled',
		],
		[
			false,
			'disabled',
		],
		[
			true,
			'forced',
		],
		[
			'auto',
			'auto',
		],
	])('maps enabled=%s to %s', (enabled, mode) => {
		setEnabled(enabled);

		expect(getExternalSoftphoneConfig().mode).toBe(mode);
	});
});
