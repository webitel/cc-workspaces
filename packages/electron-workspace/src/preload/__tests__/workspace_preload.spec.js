import { EventEmitter } from 'node:events';
import Module, { createRequire } from 'node:module';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'vuex';

import callModule from '../../../../../src/features/modules/call/call';
import chatModule from '../../../../../src/features/modules/chat/store/chat';
import workspaceModule from '../../../../../src/ui/store/agent-workspace';

const nodeRequire = createRequire(import.meta.url);
const WORKSPACE_URL = 'https://example.test/workspace';

const flush = () => new Promise((resolve) => setTimeout(resolve));

const crossBridge = (value) => {
	if (typeof value === 'function')
		return (...args) => {
			const result = value(...args.map(crossBridge));
			return typeof result?.then === 'function'
				? result.then(crossBridge)
				: crossBridge(result);
		};
	if (value === null || typeof value !== 'object') return value;
	if (Array.isArray(value)) return Object.freeze(value.map(crossBridge));
	if (Object.getPrototypeOf(Object.getPrototypeOf(value) ?? {}) !== null)
		throw new Error('An object could not be cloned');
	return Object.freeze(
		Object.fromEntries(
			Object.entries(value).map(([key, item]) => [
				key,
				crossBridge(item),
			]),
		),
	);
};

class NativeSip {
	static instances = [];
	handlers = {};
	sessions = {};
	answered = [];
	register = vi.fn(async () => {});
	unregister = vi.fn(async () => 0);
	destroy = vi.fn();
	call = vi.fn(async () => {});

	constructor(options) {
		this.options = options;
		NativeSip.instances.push(this);
	}

	on(event, handler) {
		this.handlers[event] = handler;
	}

	sipSessionBySipId(id) {
		return this.sessions[id] ?? null;
	}

	addSession(id, callId) {
		const { answered } = this;
		this.sessions[id] = {
			id,
			callId,
			instance: this,
			answer() {
				answered.push(this.id);
				return true;
			},
		};
		return this.sessions[id];
	}
}

class SdkWebPhone {
	type = 'webrtc';
	unregister = vi.fn(async () => {});

	constructor(...args) {
		this.args = args;
	}
}

describe('workspace preload', () => {
	let ipc;
	let page;
	let store;
	let sipChecked;
	let config;
	let windowListeners;
	let executeInMainWorld;

	const createCli = (phone = new SdkWebPhone('sdk')) => ({
		phone,
		emit: vi.fn(),
		call: vi.fn(),
		deviceConfig: vi.fn(async () => ({
			auth: 'agent',
		})),
		onNewCallSession: vi.fn(),
		registerCallClient: vi.fn(async function (next) {
			this.phone = next;
		}),
	});

	const start = async (href = WORKSPACE_URL) => {
		windowListeners = {};
		page = vm.createContext({
			console,
		});
		page.window = page;
		page.$store = store;
		vi.stubGlobal('location', {
			href,
		});
		vi.spyOn(window, 'addEventListener').mockImplementation(
			(event, handler) => {
				windowListeners[event] = handler;
			},
		);
		for (const name of [
			'workspace',
			'workspace_bridge',
			'workspace_adapter',
		]) {
			delete nodeRequire.cache[nodeRequire.resolve(`../${name}.js`)];
		}
		nodeRequire('../workspace.js');
		await flush();
		windowListeners.DOMContentLoaded();
	};

	const commit = (type, payload) =>
		store.mutation(
			{
				type,
				payload,
			},
			store.state,
		);
	const dispatched = (type, payload) =>
		store.action(
			{
				type,
				payload,
			},
			store.state,
		);
	const sent = (channel) =>
		ipc.send.mock.calls
			.filter(([name]) => name === channel)
			.map(([, data]) => data);
	const createWorkspaceStore = () =>
		createStore({
			modules: {
				workspace: {
					...workspaceModule,
					state: () => ({
						stateHistory: [],
					}),
				},
				features: {
					namespaced: true,
					modules: {
						call: {
							...callModule,
							state: () => ({
								callList: [],
							}),
						},
						chat: {
							...chatModule,
							actions: {
								...chatModule.actions,
								HANDLE_CHAT_EVENT: vi.fn(),
								LOAD_CLOSED_CHATS: vi.fn(),
								RESET_CHAT_HISTORY: vi.fn(),
								RESET_WORKSPACE: vi.fn(),
								_RESET_UNREAD_COUNT: vi.fn(),
							},
						},
					},
				},
			},
		});
	const call = (fields) => ({
		id: '1',
		displayName: 'Ann',
		isHold: false,
		answeredAt: 0,
		variables: {
			link: 'https://example.test/a',
		},
		queue: {
			queue_name: 'Q',
		},
		...fields,
	});

	beforeEach(() => {
		NativeSip.instances = [];
		sipChecked = true;
		config = {
			useSIP: true,
			timeoutSIP: '90',
			codecs: [
				'opus',
			],
			debugMode: false,
			openUrlOnAnswer: 'link',
		};
		ipc = new EventEmitter();
		ipc.send = vi.fn();
		ipc.invoke = vi.fn(async (channel) =>
			channel === 'sip_checked' ? sipChecked : config,
		);
		store = {
			state: {
				features: {
					call: {
						callList: [],
					},
				},
			},
			dispatch: vi.fn(),
			subscribe: (handler) => {
				store.mutation = handler;
			},
			subscribeAction: (handler) => {
				store.action = handler;
			},
		};
		executeInMainWorld = vi.fn(({ func, args }) =>
			vm.runInContext(`(${func})`, page)(...args.map(crossBridge)),
		);

		vi.stubGlobal('process', {
			...process,
			argv: [
				'electron',
				`--workspace-url=${WORKSPACE_URL}`,
			],
		});
		const load = Module._load;
		vi.spyOn(Module, '_load').mockImplementation((request, ...rest) => {
			if (request === 'electron')
				return {
					ipcRenderer: ipc,
					contextBridge: {
						executeInMainWorld,
					},
				};
			if (request === 'electron-sip')
				return {
					SipClient: NativeSip,
				};
			return load(request, ...rest);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it.each([
		'https://other.test/workspace',
		'file:///err-message/index.html',
	])('does not connect to %s', async (href) => {
		await start(href);

		expect(executeInMainWorld).not.toHaveBeenCalled();
		expect(store.mutation).toBeUndefined();
	});

	it('leaves nothing on the page window', async () => {
		await start();

		expect(Object.keys(page).sort()).toEqual([
			'$store',
			'console',
			'window',
		]);
	});

	it('ignores a page without the workspace store', async () => {
		store = undefined;

		await expect(start()).resolves.toBeUndefined();
	});

	it('hides the notification when the page unloads', async () => {
		await start();

		windowListeners.beforeunload();

		expect(sent('destroy-notification-window')).toHaveLength(1);
	});

	it('sends the agent status to the tray and applies the status from the tray', async () => {
		await start();

		commit('features/status/SET_AGENT_INSTANCE', {
			status: 'online',
		});
		ipc.emit('change-status', {}, 'pause');
		ipc.emit('change-status', {}, 'online');
		ipc.emit('change-status', {}, 'offline');
		ipc.emit('change-status', {}, 'other');

		expect(sent('update-tray')).toEqual([
			'online',
		]);
		expect(store.dispatch.mock.calls).toEqual([
			[
				'features/status/SET_AGENT_PAUSE_STATUS',
			],
			[
				'features/status/SET_AGENT_WAITING_STATUS',
			],
			[
				'features/status/AGENT_LOGOUT',
			],
		]);
	});

	it('shows a call as plain data even when the store holds proxies', async () => {
		await start();

		commit(
			'features/call/ADD_CALL',
			call({
				variables: new Proxy(
					{
						link: 'x',
					},
					{},
				),
			}),
		);

		expect(sent('set-acive-call')).toEqual([
			{
				id: '1',
				displayName: 'Ann',
				isHold: false,
				answeredAt: 0,
				answered: false,
				queueName: 'Q',
				variables: {
					link: 'x',
				},
				isAnswerIvent: undefined,
			},
		]);
	});

	it('restores the active call from the list and survives an empty list', async () => {
		await start();

		commit('features/call/SET_CALL_LIST', [
			call({
				id: '1',
				isHold: true,
			}),
			call({
				id: '2',
			}),
		]);
		commit('features/call/SET_CALL_LIST', []);

		expect(sent('set-acive-call').map(({ id }) => id)).toEqual([
			'2',
		]);
	});

	it('marks only the first answer of a call', async () => {
		await start();
		const active = call();

		dispatched('features/call/HOLD_OTHER_CALLS', active);
		dispatched('features/call/HOLD_OTHER_CALLS', active);

		expect(
			sent('set-acive-call').map(({ isAnswerIvent }) => isAnswerIvent),
		).toEqual([
			true,
			false,
		]);
	});

	it('updates the call by id or the one on the workspace', async () => {
		store = createWorkspaceStore();
		await start();
		const first = call({
			id: '1',
			allowHold: true,
			toggleHold: vi.fn(),
		});
		const second = call({
			id: '2',
			allowHold: true,
			mute: vi.fn(),
			toggleHold: vi.fn(),
		});
		store.commit('features/call/SET_CALL_LIST', [
			first,
			second,
		]);
		await store.dispatch('features/call/SET_WORKSPACE', second);

		await store.dispatch('features/call/TOGGLE_HOLD', {
			callId: '1',
		});
		await store.dispatch('features/call/TOGGLE_MUTE');
		await store.dispatch('features/call/TOGGLE_HOLD');

		expect(
			sent('update-acive-call').map(({ id, action }) => [
				id,
				action,
			]),
		).toEqual([
			[
				'1',
				'features/call/TOGGLE_HOLD',
			],
			[
				'2',
				'features/call/TOGGLE_MUTE',
			],
			[
				'2',
				'features/call/TOGGLE_HOLD',
			],
		]);
	});

	it('does not update a call that is not in the list', async () => {
		await start();

		dispatched('features/call/HANDLE_CALL_END', {
			id: 'missing',
		});

		expect(sent('update-acive-call')).toEqual([]);
	});

	it('removes the call and offers the next one', async () => {
		await start();
		const { state } = store;

		commit('features/call/REMOVE_CALL', call());
		state.features.call.callList = [
			call({
				id: '2',
			}),
		];
		commit('features/call/REMOVE_CALL', call());

		expect(
			sent('remove-call-info').map(({ removeId, reserveCall }) => [
				removeId,
				reserveCall?.id,
			]),
		).toEqual([
			[
				'1',
				undefined,
			],
			[
				'1',
				'2',
			],
		]);
	});

	it.each([
		[
			'answer',
			'features/call/ANSWER',
		],
		[
			'reject',
			'features/call/HANGUP',
		],
		[
			'hold',
			'features/call/TOGGLE_HOLD',
		],
		[
			'mute',
			'features/call/TOGGLE_MUTE',
		],
	])('runs %s from the call window', async (action, type) => {
		await start();

		ipc.emit(
			'call-action',
			{},
			{
				id: '7',
				action,
			},
		);

		expect(store.dispatch.mock.calls).toEqual([
			[
				type,
				{
					callId: '7',
				},
			],
		]);
	});

	it('opens the link of an accepted chat until the chat is removed', async () => {
		store = createWorkspaceStore();
		await start();
		const chat = {
			id: 'c',
			conversationId: 'c',
			variables: {
				link: 'x',
			},
			members: [],
			join: vi.fn(),
		};

		await store.dispatch('features/chat/SET_WORKSPACE', chat);
		await store.dispatch('features/chat/ACCEPT');
		await store.dispatch('features/chat/HANDLE_INVITE_ACTION', {
			action: 'user_invite',
			chat,
		});
		await store.dispatch('features/chat/ACCEPT');
		await store.dispatch('features/chat/HANDLE_DESTROY_ACTION', {
			chat,
		});
		await store.dispatch('features/chat/ACCEPT');

		expect(sent('set-acive-chat')).toEqual([
			{
				id: 'c',
				variables: {
					link: 'x',
				},
			},
		]);
	});

	it('follows the session and connection popups', async () => {
		await start();
		ipc.send.mockClear();

		dispatched('workspace/CLOSE_SESSION');
		dispatched('features/globals/OPEN_DISCONNECT_POPUP');
		dispatched('features/globals/CLOSE_DISCONNECT_POPUP');

		expect(ipc.send.mock.calls.map(([channel]) => channel)).toEqual([
			'destroy-notification-window',
			'destroy-notification-window',
			'open-disconnect-popup',
			'hide-disconnect-popup',
		]);
	});

	it('dials the number from a link', async () => {
		await start();
		page.cli = createCli();

		ipc.emit('make-call', {}, 'wtel:100');

		expect(page.cli.call.mock.calls).toEqual([
			[
				{
					destination: 'wtel:100',
				},
			],
		]);
	});

	describe('phone', () => {
		const changeSip = async (isSIP) => {
			ipc.emit(
				'change-SIP',
				{},
				{
					isSIP,
					timeoutSIP: '90',
					codecs: [],
					debugMode: true,
				},
			);
			await flush();
			await flush();
		};

		it('replaces the web phone with the native one on session start', async () => {
			await start();
			const webPhone = new SdkWebPhone('sdk');
			page.cli = createCli(webPhone);

			dispatched('features/status/SUBSCRIBE_STATUS');
			await flush();
			await flush();

			const [native] = NativeSip.instances;
			expect(webPhone.unregister).toHaveBeenCalledTimes(1);
			expect(page.cli.deviceConfig).toHaveBeenCalledWith('sip');
			expect(native.register.mock.calls).toEqual([
				[
					{
						register_sec: '90',
						codecs: [
							'opus',
						],
						auth: 'agent',
					},
				],
			]);
			expect(page.cli.phone.type).toBe('sip');
			expect(page.cli.emit.mock.calls).toEqual([
				[
					'phone_registered',
					false,
				],
			]);
			expect(page.cli.phone.isRegistered()).toBe(false);

			native.handlers.registered('device');

			expect(page.cli.phone.isRegistered()).toBe(true);
			expect(page.cli.emit).toHaveBeenLastCalledWith('phone_registered', true);

			native.handlers.unregistered('device');

			expect(page.cli.phone.isRegistered()).toBe(false);
			expect(page.cli.emit).toHaveBeenCalledTimes(2);
		});

		it('does nothing on session start while there is no client', async () => {
			await start();

			dispatched('features/status/SUBSCRIBE_STATUS');
			await flush();

			expect(NativeSip.instances).toEqual([]);
		});

		it('passes a new session and answers it on the native object', async () => {
			await start();
			page.cli = createCli();
			await changeSip(true);
			const [native] = NativeSip.instances;

			native.handlers.newSession(native.addSession('sid', 'call'));
			const [[session]] = page.cli.onNewCallSession.mock.calls;
			await session.answer({
				audio: true,
			});

			expect(session.id).toBe('sid');
			expect(session.callId).toBe('call');
			expect(session.getPeerMedia()).toHaveLength(0);
			expect(native.answered).toEqual([
				'sid',
			]);
		});

		it('finds sessions synchronously, dials and echoes call options', async () => {
			await start();
			page.cli = createCli();
			await changeSip(true);
			const [native] = NativeSip.instances;
			native.addSession('sid', 'call');
			const { phone } = page.cli;

			expect(phone.sipSessionBySipId('sid').id).toBe('sid');
			expect(phone.sipSessionByCallId('none')).toBeNull();
			expect(
				await phone.callOption({
					audio: true,
				}),
			).toEqual({
				audio: true,
			});
			await phone.call({
				destination: '100',
				params: new Map(),
			});
			expect(native.call.mock.calls).toEqual([
				[
					{
						destination: '100',
					},
				],
			]);
		});

		it('returns to the web phone of the SDK when native SIP is off', async () => {
			await start();
			page.cli = createCli();
			await changeSip(true);
			const [native] = NativeSip.instances;

			await changeSip(false);

			expect(native.unregister).toHaveBeenCalledTimes(1);
			expect(native.destroy).toHaveBeenCalledTimes(1);
			expect(page.cli.phone).toBeInstanceOf(SdkWebPhone);
			expect(page.cli.phone.args).toEqual([
				'electron',
				true,
			]);
		});

		it('keeps the web phone when native SIP is not selected', async () => {
			sipChecked = false;
			await start();
			const webPhone = new SdkWebPhone('sdk');
			page.cli = createCli(webPhone);

			await changeSip(true);

			expect(page.cli.phone).toBe(webPhone);
			expect(webPhone.unregister).not.toHaveBeenCalled();
			expect(NativeSip.instances).toEqual([]);
		});

		it('replaces the previous native client on a repeated switch', async () => {
			await start();
			page.cli = createCli();

			await changeSip(true);
			await changeSip(true);

			const [first, second] = NativeSip.instances;
			expect(first.destroy).toHaveBeenCalledTimes(1);
			expect(second.register).toHaveBeenCalledTimes(1);
		});
	});
});
