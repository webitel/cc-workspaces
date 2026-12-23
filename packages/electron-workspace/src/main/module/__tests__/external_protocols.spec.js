import { beforeEach, describe, expect, it, vi } from 'vitest';
import { limitExternalProtocols } from '../external_protocols';

describe('limitExternalProtocols', () => {
	let request;

	beforeEach(() => {
		const setPermissionRequestHandler = vi.fn();
		limitExternalProtocols({
			setPermissionRequestHandler,
		});
		const [handler] = setPermissionRequestHandler.mock.calls[0];
		request = (permission, details = {}) => {
			const callback = vi.fn();
			handler({}, permission, callback, details);
			expect(callback).toHaveBeenCalledOnce();
			return callback.mock.calls[0][0];
		};
	});

	it.each([
		[
			'https://example.test/',
			true,
		],
		[
			'mailto:agent@example.test',
			true,
		],
		[
			'tel:100',
			true,
		],
		[
			'smb://example.test/share',
			false,
		],
		[
			'file:///share',
			false,
		],
		[
			'wtel:100',
			false,
		],
		[
			undefined,
			false,
		],
	])(
		'answers the request to open %s outside with %s',
		(externalURL, granted) => {
			expect(
				request('openExternal', {
					externalURL,
				}),
			).toBe(granted);
		},
	);

	it.each([
		'media',
		'notifications',
		'display-capture',
		'fullscreen',
		'clipboard-sanitized-write',
	])('keeps the %s permission granted', (permission) => {
		expect(request(permission)).toBe(true);
	});
});
