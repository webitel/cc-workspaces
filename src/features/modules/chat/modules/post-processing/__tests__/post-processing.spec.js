import { WebSocketConnectionState } from '../../../../../../ui/enums/WebSocketConnectionState.enum.ts';
import postProcessingModule from '../store/post-processing';

const { getters } = postProcessingModule;

const conversation = (conversationId, closedAt = 0, extra = {}) => ({
	conversationId,
	closedAt,
	...extra,
});

const createRootState = ({
	conversations,
	unprocessed = [],
	state = WebSocketConnectionState.Connected,
}) => ({
	client: {
		state,
		getClientSync: () => ({
			allConversations: () => conversations,
		}),
	},
	features: {
		chat: {
			closed: {
				unprocessed: {
					chatsList: unprocessed,
				},
			},
		},
	},
});

const getIds = (rootState) =>
	getters
		.CHATS_IN_POSTPROCESSING({}, {}, rootState)
		.map((chat) => chat.conversationId);

describe('postProcessing store: CHATS_IN_POSTPROCESSING', () => {
	it('puts the last closed chat first when chats were closed out of arrival order', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a', 3000),
				conversation('b', 1000),
				conversation('c', 2000),
			],
		});

		expect(getIds(rootState)).toEqual([
			'a',
			'c',
			'b',
		]);
	});

	it('gives the same order when the client holds the chats in reverse arrival order', () => {
		const rootState = createRootState({
			conversations: [
				conversation('c', 2000),
				conversation('b', 1000),
				conversation('a', 3000),
			],
		});

		expect(getIds(rootState)).toEqual([
			'a',
			'c',
			'b',
		]);
	});

	it('keeps the client order for chats closed at the same time', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a', 1000),
				conversation('b', 2000),
				conversation('c', 1000),
			],
		});

		expect(getIds(rootState)).toEqual([
			'b',
			'a',
			'c',
		]);
	});

	it('leaves out chats that are still open', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a'),
				conversation('b', 1000),
			],
		});

		expect(getIds(rootState)).toEqual([
			'b',
		]);
	});

	it('leaves out chats already present in the unprocessed list', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a', 1000),
				conversation('b', 2000),
			],
			unprocessed: [
				{
					id: 'b',
				},
			],
		});

		expect(getIds(rootState)).toEqual([
			'a',
		]);
	});

	it('leaves out video call chats', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a', 1000),
				conversation('b', 2000, {
					meetingId: 'meeting',
				}),
			],
		});

		expect(getIds(rootState)).toEqual([
			'a',
		]);
	});

	it('does not reorder the list the client returned', () => {
		const conversations = [
			conversation('b', 1000),
			conversation('a', 3000),
		];
		const rootState = createRootState({
			conversations,
		});

		getIds(rootState);

		expect(conversations.map((chat) => chat.conversationId)).toEqual([
			'b',
			'a',
		]);
	});

	it('returns nothing while the socket is not connected', () => {
		const rootState = createRootState({
			conversations: [
				conversation('a', 1000),
			],
			state: WebSocketConnectionState.Connecting,
		});

		expect(getIds(rootState)).toEqual([]);
	});
});
