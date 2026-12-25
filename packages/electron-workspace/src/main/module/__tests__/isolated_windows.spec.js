import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nodeRequire = createRequire(import.meta.url);

const createdWith = vi.fn();

class BrowserWindow {
	webContents = {
		on: vi.fn(),
	};
	on = vi.fn();
	center = vi.fn();
	flashFrame = vi.fn();
	focus = vi.fn();
	loadFile = vi.fn();
	loadURL = vi.fn();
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
	shell: {},
};

const config = {
	config: () => ({}),
};

describe('auxiliary windows', () => {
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
});
