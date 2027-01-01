import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SsoWindow from '../sso_window';

const LOGIN_PAGE = 'https://example.test/app/auth/?redirectTo=%2Fworkspace%2F';
const START = `https://example.test/api/login/xAdu3fgb5q89?redirect_uri=${encodeURIComponent(LOGIN_PAGE)}`;

const createBrowserWindow = () => {
	const instances = [];

	class FakeBrowserWindow {
		handlers = {};
		destroyed = false;

		constructor(options) {
			this.options = options;
			this.loadURL = vi.fn(() => Promise.resolve());
			this.webContents = {
				handlers: {},
				on(event, handler) {
					this.handlers[event] = handler;
				},
				setWindowOpenHandler(handler) {
					this.openHandler = handler;
				},
			};
			instances.push(this);
		}

		on(event, handler) {
			this.handlers[event] = handler;
		}

		isDestroyed() {
			return this.destroyed;
		}

		destroy() {
			this.destroyed = true;
			this.handlers.closed();
		}

		go(event, url, isMainFrame = true) {
			const details = {
				url,
				isMainFrame,
				preventDefault: vi.fn(),
			};
			this.webContents.handlers[event](details);
			return details.preventDefault;
		}
	}

	return {
		FakeBrowserWindow,
		instances,
	};
};

const setup = () => {
	const { FakeBrowserWindow, instances } = createBrowserWindow();
	const sso = new SsoWindow(FakeBrowserWindow);
	const parent = {};
	const onComplete = vi.fn();
	const open = (url = START) =>
		sso.open(url, {
			parent,
			onComplete,
		});

	return {
		sso,
		parent,
		onComplete,
		open,
		instances,
	};
};

describe('SsoWindow', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('opens an isolated window in the shared session', () => {
		const { open, parent, instances } = setup();

		open();

		expect(instances[0].options.parent).toBe(parent);
		expect(instances[0].options.webPreferences).toEqual({
			nodeIntegration: false,
			contextIsolation: true,
			sandbox: true,
		});
		expect(instances[0].loadURL).toHaveBeenCalledExactlyOnceWith(START);
	});

	it.each([
		'will-redirect',
		'will-navigate',
	])('closes and reports the return url on %s', (event) => {
		const { open, onComplete, instances } = setup();
		const returnUrl = `${LOGIN_PAGE}&error=oauth.complete.error&error_description=denied`;
		open();

		expect(instances[0].go(event, returnUrl)).toHaveBeenCalled();
		vi.runAllTimers();

		expect(instances[0].destroyed).toBe(true);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(returnUrl);
	});

	it.each([
		'https://idp.example.org/authorize?client_id=1',
		'https://example.test/api/login/complete?code=1&state=2',
		'https://idp.example.org/app/auth/',
	])('lets the flow go on to %s', (url) => {
		const { open, onComplete, instances } = setup();
		open();

		expect(instances[0].go('will-redirect', url)).not.toHaveBeenCalled();
		vi.runAllTimers();

		expect(instances[0].destroyed).toBe(false);
		expect(onComplete).not.toHaveBeenCalled();
	});

	it('ignores the return url inside an iframe', () => {
		const { open, instances } = setup();
		open();

		expect(
			instances[0].go('will-redirect', LOGIN_PAGE, false),
		).not.toHaveBeenCalled();
	});

	it('keeps a single window', () => {
		const { open, instances } = setup();

		open();
		open();

		expect(instances).toHaveLength(2);
		expect(instances[0].destroyed).toBe(true);
		expect(instances[1].destroyed).toBe(false);
	});

	it('does not report anything when closed before the return is handled', () => {
		const { sso, open, onComplete, instances } = setup();
		open();
		instances[0].go('will-redirect', LOGIN_PAGE);

		sso.close();
		vi.runAllTimers();

		expect(onComplete).not.toHaveBeenCalled();
	});

	it('can be opened again after the user closed it', () => {
		const { sso, open, onComplete, instances } = setup();
		open();

		instances[0].destroy();

		expect(sso.window).toBeNull();
		expect(onComplete).not.toHaveBeenCalled();
		open();
		expect(sso.window).toBe(instances[1]);
	});

	it('keeps provider popups isolated and refuses other schemes', () => {
		const { open, instances } = setup();
		open();
		const { openHandler } = instances[0].webContents;

		expect(
			openHandler({
				url: 'https://idp.example.org/mfa',
			}),
		).toMatchObject({
			action: 'allow',
			overrideBrowserWindowOptions: {
				webPreferences: {
					nodeIntegration: false,
					contextIsolation: true,
					sandbox: true,
				},
			},
		});
		expect(
			openHandler({
				url: 'smb://idp.example.org/share',
			}),
		).toEqual({
			action: 'deny',
		});
	});
});
