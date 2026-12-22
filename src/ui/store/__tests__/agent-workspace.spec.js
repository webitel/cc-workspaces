import { useWebSocketClient } from '../../../app/api/agent-workspace/websocket/useWebSocketClient';
import { WebSocketConnectionState } from '../../enums/WebSocketConnectionState.enum';
import WorkspaceStates from '../../enums/WorkspaceState.enum';
import workspaceModule from '../agent-workspace';

const destroyCliInstanceMock = vi.fn();
const webSocketClientController = useWebSocketClient();

vi.spyOn(webSocketClientController, 'destroyClient').mockImplementation(
	destroyCliInstanceMock,
);

describe('workspace store: actions', () => {
	const context = {
		state: {
			stateHistory: [],
		},
		rootState: {
			client: webSocketClientController,
		},
		dispatch: vi.fn(),
		commit: vi.fn(),
	};

	beforeEach(() => {
		context.state = {
			stateHistory: [],
		};
		context.dispatch.mockClear();
		context.commit.mockClear();
	});

	it('OPEN_SESSION dispatches status subscription', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/status/SUBSCRIBE_STATUS',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches now/SET_NOW_WATCHER (inits reactive time)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'ui/now/SET_NOW_WATCHER',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches call/SUBSCRIBE_CALLS (subscribes to calls)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/call/SUBSCRIBE_CALLS',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches chat/SUBSCRIBE_CHATS (subscribes to chats)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/chat/SUBSCRIBE_CHATS',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches job/SUBSCRIBE_JOBS (subscribes to jobs)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/job/SUBSCRIBE_JOBS',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches status/SUBSCRIBE_STATUS (subscribes to agent status)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/status/SUBSCRIBE_STATUS',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches call/missed/INITIALIZE_MISSED (init loads missed calls list)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/call/missed/INITIALIZE_MISSED',
			null,
			{
				root: true,
			},
		);
	});

	it('OPEN_SESSION dispatches member/SUBSRIBE_MEMBER_LIST (subscribes to loading offline queue members)', async () => {
		await workspaceModule.actions.OPEN_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'features/member/SUBSRIBE_MEMBER_LIST',
			null,
			{
				root: true,
			},
		);
	});

	it('CLOSE_SESSION dispatches now/CLEAR_NOW_WATCHER (clears reactive time watcher)', () => {
		workspaceModule.actions.CLOSE_SESSION(context);
		expect(context.dispatch).toHaveBeenCalledWith(
			'ui/now/CLEAR_NOW_WATCHER',
			null,
			{
				root: true,
			},
		);
	});

	it('CLOSE_SESSION calls calls destroy cli instance method', () => {
		workspaceModule.actions.CLOSE_SESSION(context);
		expect(destroyCliInstanceMock).toHaveBeenCalled();
	});

	it('SET_WORKSPACE_STATE commits ADD_WORKSPACE_STATE with passed state', () => {
		const task = {};
		workspaceModule.actions.SET_WORKSPACE_STATE(context, {
			type: WorkspaceStates.CALL,
			task,
		});
		expect(context.commit).toHaveBeenCalledWith('ADD_WORKSPACE_STATE', {
			type: WorkspaceStates.CALL,
			task,
		});
	});

	it('RESET_WORKSPACE_STATE commits SET_STATE_HISTORY with empty array, if init length is 0 too', () => {
		context.state.stateHistory = [];
		workspaceModule.actions.RESET_WORKSPACE_STATE(context);
		expect(context.commit).toHaveBeenCalledWith('SET_STATE_HISTORY', []);
	});

	// [Claude] WTEL-11094: a call reset must not drop an open chat from the workspace
	describe('RESET_WORKSPACE_STATE keeps alive tasks', () => {
		const chat = {
			conversationId: 'conv-1',
		};
		const endedCall = {
			id: 'call-1',
		};
		const makeContext = ({
			stateHistory,
			conversations = [],
			callList = [],
		}) => ({
			state: {
				stateHistory,
			},
			rootState: {
				client: {
					state: WebSocketConnectionState.Connected,
					getClientSync: () => ({
						allConversations: () => conversations,
					}),
				},
				features: {
					call: {
						callList,
					},
				},
			},
			commit: vi.fn(),
		});

		it('keeps the open chat on top when it is still in the client store', () => {
			const chatState = {
				type: WorkspaceStates.CHAT,
				task: chat,
			};
			const ctx = makeContext({
				stateHistory: [
					{
						type: WorkspaceStates.CALL,
						task: endedCall,
					},
					chatState,
				],
				conversations: [
					chat,
				],
			});
			workspaceModule.actions.RESET_WORKSPACE_STATE(ctx);
			expect(ctx.commit).toHaveBeenCalledWith('SET_STATE_HISTORY', [
				{
					type: WorkspaceStates.CALL,
					task: endedCall,
				},
				chatState,
			]);
		});

		it('matches the chat by conversationId, not by reference', () => {
			const chatState = {
				type: WorkspaceStates.CHAT,
				task: chat,
			};
			const ctx = makeContext({
				stateHistory: [
					chatState,
				],
				conversations: [
					{
						conversationId: 'conv-1',
					},
				],
			});
			workspaceModule.actions.RESET_WORKSPACE_STATE(ctx);
			expect(ctx.commit).toHaveBeenCalledWith('SET_STATE_HISTORY', [
				chatState,
			]);
		});

		it('falls back to the chat below an ended call', () => {
			const chatState = {
				type: WorkspaceStates.CHAT,
				task: chat,
			};
			const ctx = makeContext({
				stateHistory: [
					chatState,
					{
						type: WorkspaceStates.CALL,
						task: endedCall,
					},
				],
				conversations: [
					chat,
				],
			});
			workspaceModule.actions.RESET_WORKSPACE_STATE(ctx);
			expect(ctx.commit).toHaveBeenCalledWith('SET_STATE_HISTORY', [
				chatState,
			]);
		});

		it('drops a chat that is gone from the client store', () => {
			const ctx = makeContext({
				stateHistory: [
					{
						type: WorkspaceStates.CHAT,
						task: chat,
					},
				],
			});
			workspaceModule.actions.RESET_WORKSPACE_STATE(ctx);
			expect(ctx.commit).toHaveBeenCalledWith('SET_STATE_HISTORY', []);
		});
	});
});

describe('workspace store: mutations', () => {
	it('SET_WORKSPACE_STATE sets passed value to workspaceState state prop', () => {
		const state = {
			stateHistory: [],
		};
		const task = {};
		const _state = {
			type: WorkspaceStates.CALL,
			task,
		};
		workspaceModule.mutations.ADD_WORKSPACE_STATE(state, _state);
		expect(state.stateHistory).toEqual([
			_state,
		]);
	});
	it('SET_STATE_HISTORY sets passed value to state', () => {
		const state = {
			stateHistory: [],
		};
		const stateHistory = [
			1,
			2,
			3,
		];
		workspaceModule.mutations.SET_STATE_HISTORY(state, stateHistory);
		expect(state.stateHistory).toBe(stateHistory);
	});
});
