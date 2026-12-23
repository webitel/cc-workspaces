import { LOGOUT_MARKER_KEY } from '@webitel/ui-sdk/scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketConnectionState } from '../../../../../ui/enums/WebSocketConnectionState.enum';

const sdk = vi.hoisted(() => ({
	clients: [],
	auth: () => Promise.resolve(),
}));

vi.mock('webitel-sdk', async (importOriginal) => ({
	...(await importOriginal()),
	Client: class {
		constructor() {
			this.handlers = {};
			this.conversationStore = new Map();
			this.callStore = new Map();
			this.phone = {
				ua: {},
			};
			this.destroy = vi.fn(async () => {});
			sdk.clients.push(this);
		}

		on(event, handler) {
			this.handlers[event] = handler;
		}

		async connect() {}

		auth() {
			return sdk.auth();
		}
	},
}));

vi.mock('../../external-softphone/config', () => ({
	getExternalSoftphoneConfig: () => ({
		mode: 'forced',
	}),
}));

vi.mock('../../external-softphone/useExternalSoftphone', () => ({
	useExternalSoftphone: () => ({
		start: vi.fn(),
		stop: vi.fn(),
		clearClient: vi.fn(),
	}),
}));

const logoutInAnotherTab = () =>
	window.dispatchEvent(
		new StorageEvent('storage', {
			key: LOGOUT_MARKER_KEY,
			newValue: String(Date.now()),
		}),
	);

const load = async () => {
	const { useWebSocketClient } = await import('../useWebSocketClient');
	return useWebSocketClient();
};

describe('useWebSocketClient', () => {
	beforeEach(() => {
		vi.resetModules();
		vi.useFakeTimers();
		sdk.clients.length = 0;
		sdk.auth = () => Promise.resolve();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('reconnects after a connection drop', async () => {
		const wsClient = await load();
		await wsClient.getCliInstance();

		sdk.clients[0].handlers.disconnected();
		await vi.advanceTimersByTimeAsync(1000);

		expect(sdk.clients[0].destroy).toHaveBeenCalled();
		expect(sdk.clients).toHaveLength(2);
		expect(wsClient.state.value).toBe(WebSocketConnectionState.Connected);
	});

	it('destroys the client on logout in another tab and stays closed', async () => {
		const wsClient = await load();
		await wsClient.getCliInstance();

		logoutInAnotherTab();
		await vi.advanceTimersByTimeAsync(0);
		sdk.clients[0].handlers.disconnected();
		await vi.advanceTimersByTimeAsync(60_000);

		expect(sdk.clients[0].destroy).toHaveBeenCalledTimes(1);
		expect(wsClient.getClientSync()).toBeNull();
		expect(wsClient.state.value).toBe(WebSocketConnectionState.Disconnected);
		await expect(wsClient.getCliInstance()).rejects.toThrow();
		expect(sdk.clients).toHaveLength(1);
	});

	it('cancels a pending reconnect on logout in another tab', async () => {
		const wsClient = await load();
		await wsClient.getCliInstance();

		sdk.clients[0].handlers.disconnected();
		await vi.advanceTimersByTimeAsync(0);
		logoutInAnotherTab();
		await vi.advanceTimersByTimeAsync(60_000);

		expect(sdk.clients).toHaveLength(1);
		expect(wsClient.state.value).toBe(WebSocketConnectionState.Disconnected);
	});

	it('destroys a client that was still connecting', async () => {
		let finishAuth;
		sdk.auth = () =>
			new Promise((resolve) => {
				finishAuth = resolve;
			});
		const wsClient = await load();
		const pending = expect(wsClient.getCliInstance()).rejects.toThrow();
		await vi.advanceTimersByTimeAsync(0);

		logoutInAnotherTab();
		await vi.advanceTimersByTimeAsync(0);
		finishAuth();
		await vi.advanceTimersByTimeAsync(0);
		await pending;

		expect(sdk.clients[0].destroy).toHaveBeenCalled();
		expect(wsClient.getClientSync()).toBeNull();
		expect(wsClient.state.value).toBe(WebSocketConnectionState.Disconnected);
	});

	it('does nothing harmful when there is no client yet', async () => {
		const wsClient = await load();

		logoutInAnotherTab();
		await vi.advanceTimersByTimeAsync(0);

		expect(sdk.clients).toHaveLength(0);
		expect(wsClient.getClientSync()).toBeNull();
	});
});
