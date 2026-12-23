import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nodeRequire = createRequire(import.meta.url);

const createdWith = vi.fn();

class BrowserWindow {
	webContents = {
		loadURL: vi.fn(async () => {}),
		on: vi.fn(),
		setWindowOpenHandler: vi.fn(),
	};
	on = vi.fn();
	maximize = vi.fn();
	center = vi.fn();
	flashFrame = vi.fn();
	focus = vi.fn();
	loadFile = vi.fn();
	loadURL = vi.fn(async () => {});
	setAlwaysOnTop = vi.fn();
	setAppDetails = vi.fn();
	show = vi.fn();

	constructor(options) {
		createdWith(options);
	}
}

const electron = {
	app: {
		getAppPath: () => '/app',
	},
	BrowserWindow,
	screen: {
		getPrimaryDisplay: () => ({
			workAreaSize: {
				width: 1920,
				height: 1080,
			},
		}),
	},
	shell: {
		openExternal: vi.fn(),
	},
};

const config = {
	config: () => ({}),
};

describe('desktop windows', () => {
	beforeEach(() => {
		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, ...rest) => {
			if (request === 'electron') return electron;
			if (request.endsWith('shared/config')) return config;
			return load(request, ...rest);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		createdWith.mockClear();
	});

	it.each([
		[
			'webitel_call_notification',
			'call.js',
		],
		[
			'webitel_disconnect_notification',
			'disconnect.js',
		],
		[
			'webitel_load_config',
			'load-config.js',
		],
	])('%s opens isolated from Node with its own preload', (module, preload) => {
		const Window = nodeRequire(`../${module}.js`);

		new Window().createWindow();

		const { webPreferences } = createdWith.mock.calls[0][0];
		expect(webPreferences).toEqual({
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true,
			preload: expect.any(String),
		});
		expect(path.basename(webPreferences.preload)).toBe(preload);
		expect(path.basename(path.dirname(webPreferences.preload))).toBe('preload');
	});

	it('workspace opens isolated from Node and passes its url to the preload', () => {
		const Workspace = nodeRequire('../webitel_workspace.js');

		new Workspace().createWindow('https://example.test/workspace');

		const { webPreferences } = createdWith.mock.calls[0][0];
		expect(webPreferences).toEqual({
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: false,
			preload: expect.stringMatching(/preload[\\/]workspace\.js$/),
			additionalArguments: [
				'--workspace-url=https://example.test/workspace',
			],
		});
	});

	it.each([
		[
			'https://example.test/a',
			1,
		],
		[
			'http://example.test/a',
			1,
		],
		[
			'smb://example.test/a',
			0,
		],
		[
			'file:///a',
			0,
		],
	])('call notification opens %s outside %i times', (url, times) => {
		electron.shell.openExternal.mockClear();
		const CallNotification = nodeRequire('../webitel_call_notification.js');
		const notification = new CallNotification();
		notification.createWindow();
		const [, navigate] = notification.window.webContents.on.mock.calls.find(
			([event]) => event === 'will-navigate',
		);
		const event = {
			preventDefault: vi.fn(),
		};

		navigate(event, url);

		expect(event.preventDefault).toHaveBeenCalled();
		expect(electron.shell.openExternal).toHaveBeenCalledTimes(times);
	});

	it.each([
		[
			'https://example.test/a',
			1,
		],
		[
			'http://example.test/a',
			1,
		],
		[
			'smb://example.test/a',
			0,
		],
		[
			'file:///a',
			0,
		],
	])('call notification opens no window for %s and sends it outside %i times', (url, times) => {
		electron.shell.openExternal.mockClear();
		const CallNotification = nodeRequire('../webitel_call_notification.js');
		const notification = new CallNotification();
		notification.createWindow();
		const [[openWindow]] =
			notification.window.webContents.setWindowOpenHandler.mock.calls;

		expect(
			openWindow({
				url,
			}),
		).toEqual({
			action: 'deny',
		});
		expect(electron.shell.openExternal).toHaveBeenCalledTimes(times);
	});
});
