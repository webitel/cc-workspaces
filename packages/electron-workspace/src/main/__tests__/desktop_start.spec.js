import Module, { createRequire } from 'node:module';
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';

const nodeRequire = createRequire(import.meta.url);

describe('desktop start', () => {
	const { platform } = process;
	const conf = {};
	const appHandlers = {};
	const makeCall = vi.fn();
	const start = vi.fn();
	const autoUpdater = {
		on: vi.fn(),
		setFeedURL: vi.fn(),
		checkForUpdatesAndNotify: vi.fn(async () => null),
	};

	beforeAll(() => {
		const stubs = {
			electron: {
				app: {
					commandLine: {
						appendSwitch: vi.fn(),
					},
					setAsDefaultProtocolClient: vi.fn(),
					requestSingleInstanceLock: () => true,
					on: (event, handler) => {
						appHandlers[event] = handler;
					},
				},
				ipcMain: {
					on: vi.fn(),
					handle: vi.fn(),
				},
				powerMonitor: {
					on: vi.fn(),
				},
			},
			'electron-updater': {
				autoUpdater,
			},
			'../shared/config': {
				config: () => conf,
			},
			'./windows': class {
				start = start;
				makeCall = makeCall;
				restoreWindow = vi.fn();
			},
			'./module/webitel_tray': class {
				on = vi.fn();
			},
			'./module/webitel_login_item': {
				syncFromConfig: vi.fn(),
			},
		};
		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, ...rest) =>
			Object.hasOwn(stubs, request) ? stubs[request] : load(request, ...rest),
		);
		nodeRequire('../index.js');
	});

	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		Object.defineProperty(process, 'platform', {
			configurable: true,
			value: 'win32',
		});
	});

	afterEach(() => {
		vi.useRealTimers();
		Object.defineProperty(process, 'platform', {
			configurable: true,
			value: platform,
		});
	});

	afterAll(() => {
		vi.restoreAllMocks();
	});

	it('checks for updates over https', async () => {
		conf.updateEndpoint = 'https://updates.example.test/desktop';

		appHandlers.ready();
		await vi.advanceTimersByTimeAsync(0);

		expect(autoUpdater.setFeedURL).toHaveBeenCalledWith(conf.updateEndpoint);
		expect(autoUpdater.checkForUpdatesAndNotify).toHaveBeenCalledOnce();
		expect(start).toHaveBeenCalledOnce();
	});

	it.each([
		'http://updates.example.test/desktop',
		'updates.example.test/desktop',
		undefined,
	])(
		'opens the app without an update check for the %s endpoint',
		(endpoint) => {
			conf.updateEndpoint = endpoint;

			appHandlers.ready();

			expect(autoUpdater.setFeedURL).not.toHaveBeenCalled();
			expect(autoUpdater.checkForUpdatesAndNotify).not.toHaveBeenCalled();
			expect(start).toHaveBeenCalledOnce();
		},
	);

	it.each([
		[
			'wtel:100',
			'100',
		],
		[
			'wtel:test;x=1',
			null,
		],
	])('passes the number from %s to the window as %s', (link, destination) => {
		appHandlers['second-instance']({}, [
			'webitel.exe',
			link,
		]);

		expect(makeCall).toHaveBeenCalledWith(destination);
	});

	it('sets up every new session', () => {
		const setPermissionRequestHandler = vi.fn();

		appHandlers['session-created']({
			setPermissionRequestHandler,
		});

		expect(setPermissionRequestHandler).toHaveBeenCalledOnce();
	});
});
