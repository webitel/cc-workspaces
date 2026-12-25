import { applyTransform, notify } from '@webitel/api-services/api/transformers';

import AgentChatsAPI from '../../../../../../app/api/agent-workspace/endpoints/agent-info/agent-chats';
import CatalogAPI from '../../../../../../app/api/agent-workspace/endpoints/catalog/CatalogAPIRepository';
import i18n from '../../../../../../app/locale/i18n';
import { formatChatMessages } from '../../../scripts/formatChatMessages';
import processed from '../modules/processed/store/processed';
import unprocessed from '../modules/unprocessed/store/unprocessed';

const { t } = i18n.global;

// keep the sdk prototype: id/allowReporting/attempt are getters, a spread drops them [WTEL-10347]
const withMessages = (chat, messages) =>
	Object.create(Object.getPrototypeOf(chat), {
		...Object.getOwnPropertyDescriptors(chat),
		messages: {
			value: messages,
			writable: true,
			enumerable: true,
			configurable: true,
		},
		postProcessData: {
			get: () => chat.postProcessData,
			set: (value) => {
				chat.postProcessData = value;
			},
			enumerable: true,
			configurable: true,
		},
	});

const state = {
	isClosedChatLoaded: false,
	closedChatFirstMessageId: null,
	next: false,
};

const getters = {
	IS_CHAT_ON_WORKSPACE_CLOSED: (state, getters, rootState, rootGetters) =>
		!!rootGetters['features/chat/CHAT_ON_WORKSPACE'].closedAt,
	ALL_CLOSED_CHATS: (state) => [
		...state.unprocessed.chatsList,
		...state.processed.chatsList,
	],
};

const actions = {
	LOAD_CLOSED_CHATS: async (context) => {
		await context.dispatch('LOAD_UNPROCESSED');
		await context.dispatch('LOAD_PROCESSED');
	},
	MARK_AS_PROCESSED: async (context, chat) => {
		try {
			await AgentChatsAPI.markChatProcessed(chat.id);
			await context.dispatch('LOAD_CLOSED_CHATS');
		} catch (err) {
			throw applyTransform(err, [
				notify(({ callback }) =>
					callback({
						type: 'error',
						text: t('errorNotifications.markChatProcessed'),
					}),
				),
			]);
		}
	},
	LOAD_UNPROCESSED: (context) =>
		context.dispatch(
			'features/chat/closed/unprocessed/LOAD_UNPROCESSED_CHATS',
			null,
			{
				root: true,
			},
		),
	LOAD_PROCESSED: (context) =>
		context.dispatch(
			'features/chat/closed/processed/LOAD_PROCESSED_CHATS',
			null,
			{
				root: true,
			},
		),

	LOAD_CLOSED_CHAT: async (context, chat) => {
		let chatWithMessages = chat;
		context.commit('SET_NEXT', false);
		try {
			/**
			 * @author @OleksandrPalonnyi
			 *
			 * [WTEL-9955](https://webitel.atlassian.net/browse/WTEL-9955)
			 *
			 * conversationId is needed when the chat is closed and post-processing is
			 * in progress, because chat.id doesn't resolve a closed chat (backend specific) [WTEL-9955]
			 */
			// the dialog lives on after a transfer: cut it where this agent left [WTEL-10384]
			const { items, next } = await CatalogAPI.getChatMessagesList({
				chatId: chat.conversationId || chat.id,
				offsetDate: chat.closedAt,
			});

			chatWithMessages = withMessages(chat, formatChatMessages(items));
			context.commit('SET_NEXT', next);
		} catch (err) {
			throw applyTransform(err, [
				notify,
			]);
		} finally {
			await context.dispatch('features/chat/SET_WORKSPACE', chatWithMessages, {
				root: true,
			});
			context.commit('SET_IS_CLOSED_CHAT_LOADED', true);
		}

		return chatWithMessages;
	},

	LOAD_MORE_CLOSED_CHAT_MESSAGES: async (context) => {
		const chat = context.rootGetters['features/chat/CHAT_ON_WORKSPACE'];
		const messages = chat.messages || [];
		const oldestMessage = messages[0];
		if (!oldestMessage) return;

		const chatId = chat.conversationId || chat.id;

		try {
			const { items, next } = await CatalogAPI.getChatMessagesList({
				chatId,
				offsetDate: oldestMessage.createdAt,
			});

			const currentChat =
				context.rootGetters['features/chat/CHAT_ON_WORKSPACE'];
			if ((currentChat?.conversationId || currentChat?.id) !== chatId) return;

			const olderMessages = formatChatMessages(items);

			context.commit('SET_NEXT', next);
			await context.dispatch(
				'features/chat/SET_WORKSPACE',
				withMessages(chat, [
					...olderMessages,
					...messages,
				]),
				{
					root: true,
				},
			);
		} catch (err) {
			throw applyTransform(err, [
				notify,
			]);
		}
	},
	OPEN_CLOSED_CHAT: async (context, chat) => {
		if (!chat.contact?.id) {
			await context.dispatch('LOAD_CLOSED_CHAT', chat);
		} else {
			context.commit('SET_CLOSED_CHAT_FIRST_MESSAGE_ID', null);
			context.commit('SET_NEXT', false);
			await context.dispatch('features/chat/SET_WORKSPACE', chat, {
				root: true,
			});
		}
	},
	LOAD_CLOSED_CHAT_HISTORY: async (context, { chat, contactId }) => {
		try {
			context.dispatch('RESET_CLOSED_CHAT');

			// without a contact there is no history to search: read the dialog itself [WTEL-10935]
			if (!contactId) {
				await context.dispatch('LOAD_CLOSED_CHAT', chat);
				return;
			}

			await context.dispatch(
				'features/chat/chatHistory/LOAD_CHAT_HISTORY',
				contactId,
				{
					root: true,
				},
			);

			const isFoundInHistory = await context.dispatch(
				'FIND_TARGET_CHAT_IN_HISTORY',
				{
					chat,
					contactId,
				},
			);

			if (!isFoundInHistory) {
				// archive holds finished dialogs only; a transferred one is still open [WTEL-10384]
				const loadedChat = await context.dispatch('LOAD_CLOSED_CHAT', chat);
				const [firstMessage] = loadedChat?.messages || [];

				if (firstMessage) {
					context.commit('SET_CLOSED_CHAT_FIRST_MESSAGE_ID', firstMessage.id);
				}
			}
			// no catch here: every dispatched action notifies on its own, a second one would duplicate it
		} finally {
			context.commit('SET_IS_CLOSED_CHAT_LOADED', true);
		}
	},

	FIND_TARGET_CHAT_IN_HISTORY: async (context, { chat, contactId }) => {
		// recurses page by page; true once the target chat is found
		// history messages carry conversationId, a live chat's `.id` is channelId [WTEL-10935]
		const targetChatId = chat.conversationId || chat.id;

		const closedChatFirstMessage = await context.dispatch(
			'FIND_TARGET_CHAT_FIRST_MESSAGE',
			targetChatId,
		);

		if (closedChatFirstMessage) {
			context.commit(
				'SET_CLOSED_CHAT_FIRST_MESSAGE_ID',
				closedChatFirstMessage.id,
			);
			return true;
		}

		const { chatHistoryMessages, next } =
			context.rootState.features.chat.chatHistory;

		if (!next) return false;

		// pages run newest to oldest: past the chat's own start it can no longer appear
		const [oldestLoadedMessage] = chatHistoryMessages;
		// a live conversation has createdAt instead of startedAt [WTEL-10935]
		const startedAt = chat.startedAt || chat.createdAt;

		if (
			startedAt &&
			oldestLoadedMessage &&
			Number(oldestLoadedMessage.createdAt) < Number(startedAt)
		) {
			return false;
		}

		await context.dispatch('features/chat/chatHistory/LOAD_NEXT', contactId, {
			root: true,
		});

		return context.dispatch('FIND_TARGET_CHAT_IN_HISTORY', {
			chat,
			contactId,
		});
	},
	FIND_TARGET_CHAT_FIRST_MESSAGE: async (context, targetChatId) => {
		// try to find first message of needed chat
		const { chatHistoryMessages, next } =
			context.rootState.features.chat.chatHistory;

		return chatHistoryMessages.find((message, index) => {
			const prevMessage = chatHistoryMessages[index - 1];
			const isChatStart =
				((index === 0 && !next) || prevMessage) && // if no prevMessage - it must be end of chat history
				message.chat?.id !== prevMessage?.chat?.id;

			return message.chat?.id === targetChatId && isChatStart;
		});
	},

	RESET_CLOSED_CHAT: async (context) => {
		context.commit('SET_IS_CLOSED_CHAT_LOADED', false);
		context.commit('SET_CLOSED_CHAT_FIRST_MESSAGE_ID', null);
		context.commit('SET_NEXT', false);
	},
};

const mutations = {
	SET_CLOSED_CHAT_FIRST_MESSAGE_ID: (state, messageId) => {
		state.closedChatFirstMessageId = messageId;
	},
	SET_IS_CLOSED_CHAT_LOADED: (state, boolean) => {
		state.isClosedChatLoaded = boolean;
	},
	SET_NEXT: (state, boolean) => {
		state.next = boolean;
	},
};

export default {
	namespaced: true,
	state,
	getters,
	actions,
	mutations,
	modules: {
		unprocessed,
		processed,
	},
};
