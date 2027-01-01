import Module from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('main process start', () => {
	const checkForUpdatesAndNotify = vi.fn();
	const start = vi.fn();
	let onReady;

	beforeEach(async () => {
		vi.useFakeTimers();
		start.mockReset();

		const stubs = {
			electron: {
				app: {
					commandLine: {
						appendSwitch: vi.fn(),
					},
					setAsDefaultProtocolClient: vi.fn(),
					requestSingleInstanceLock: () => true,
					on: (event, handler) => {
						if (event === 'ready') onReady = handler;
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
				autoUpdater: {
					on: vi.fn(),
					setFeedURL: vi.fn(),
					checkForUpdatesAndNotify,
				},
			},
			'../shared/config': {
				config: () => ({
					updateEndpoint: 'https://updates.example.com/',
				}),
			},
			'./windows': class {
				start = start;
				restoreWindow = vi.fn();
			},
			'./module/webitel_tray': class {
				on = vi.fn();
			},
			'./module/window_utils': {
				isAlive: Boolean,
			},
			'./module/webitel_login_item': {
				syncFromConfig: vi.fn(),
			},
		};
		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, ...rest) =>
			Object.hasOwn(stubs, request) ? stubs[request] : load(request, ...rest),
		);
		vi.resetModules();
		await import('../index');
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('opens the app after a successful update check', async () => {
		checkForUpdatesAndNotify.mockResolvedValue(null);

		onReady();
		await vi.advanceTimersByTimeAsync(0);

		expect(start).toHaveBeenCalledOnce();
	});

	it('opens the app when the update check fails', async () => {
		checkForUpdatesAndNotify.mockRejectedValue(
			new Error('update check failed'),
		);

		onReady();
		await vi.advanceTimersByTimeAsync(0);

		expect(start).toHaveBeenCalledOnce();
	});
});
