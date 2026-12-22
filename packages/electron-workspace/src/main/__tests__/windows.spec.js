import Module, { createRequire } from 'node:module';
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';

const SERVER = 'https://new.example.test/workspace/';

const electron = {
	app: {
		relaunch: vi.fn(),
		exit: vi.fn(),
	},
	BrowserWindow: class {},
	dialog: {},
	shell: {},
};

const stubs = {
	electron,
	'../shared/localStore': class {},
	'../shared/config': {
		config: () => ({}),
	},
	'./module/webitel_config': class {
		writeConfig = vi.fn();
	},
	'./module/webitel_workspace': class {
		loadServer = vi.fn(() => Promise.resolve());
		window = {
			isDestroyed: () => false,
			loadURL: vi.fn(() => Promise.resolve()),
			webContents: {
				send: vi.fn(),
			},
		};
	},
	'./module/webitel_load_config': class {
		hide = vi.fn();
	},
	'./module/webitel_call_notification': class {},
	'./module/webitel_disconnect_notification': class {},
};

const originalLoad = Module._load;
let WebitelWindows;

beforeAll(() => {
	Module._load = function load(request, ...args) {
		if (Object.hasOwn(stubs, request)) return stubs[request];
		return originalLoad.call(this, request, ...args);
	};
	WebitelWindows = createRequire(import.meta.url)('../windows');
});

afterAll(() => {
	Module._load = originalLoad;
});

describe('restartWorkspace', () => {
	let windows;

	beforeEach(() => {
		vi.clearAllMocks();
		windows = new WebitelWindows();
	});

	it('loads the new server through the workspace and relaunches', async () => {
		windows.restartWorkspace({
			URL: SERVER,
		});

		expect(windows.workspace.loadServer).toHaveBeenCalledExactlyOnceWith(
			SERVER,
		);
		expect(windows.workspace.window.loadURL).not.toHaveBeenCalled();
		await vi.waitFor(() => expect(electron.app.exit).toHaveBeenCalledWith(0));
		expect(windows.config.writeConfig).toHaveBeenCalledOnce();
	});

	it('reports a failed load and keeps the config', async () => {
		const error = new Error('ERR_NAME_NOT_RESOLVED');
		windows.workspace.loadServer.mockRejectedValueOnce(error);

		windows.restartWorkspace({
			URL: SERVER,
		});

		await vi.waitFor(() =>
			expect(
				windows.workspace.window.webContents.send,
			).toHaveBeenCalledExactlyOnceWith('from-main', error),
		);
		expect(windows.config.writeConfig).not.toHaveBeenCalled();
		expect(electron.app.exit).not.toHaveBeenCalled();
	});
});
