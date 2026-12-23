function connectWorkspace(desktop) {
	const store = window.$store;
	if (!store) return;

	let openedChat = null;
	let WebPhone = null;

	const toPlain = (value) => JSON.parse(JSON.stringify(value));

	const createCallObject = (call) =>
		toPlain({
			allowAnswer: call.allowAnswer,
			id: call.id,
			displayName: call.displayName,
			displayNumber: call.displayNumber,
			state: call.state,
			duration: call.duration,
			direction: call.direction,
			variables: call.variables ?? {},
			muted: call.muted,
			isHold: call.isHold,
			answeredAt: call.answeredAt,
			queueName: call.queue?.queue_name,
			answered: call.answeredAt > 0,
		});

	const getActiveCall = (callList) =>
		callList.find((call) => call.isHold === false) ??
		(callList[0]?.id ? callList[0] : null);

	const showCall = (call, isAnswerIvent) =>
		desktop.showCall({
			...createCallObject(call),
			isAnswerIvent,
		});

	const updateCall = (callId, state, action) => {
		const call = callId
			? state.features.call.callList.find(({ id }) => id === callId)
			: store.getters['features/call/CALL_ON_WORKSPACE'];
		if (!call) return;

		desktop.updateCall({
			...createCallObject(call),
			action,
		});
	};

	const removeCall = (call, callList) => {
		const reserveCall = getActiveCall(callList);
		desktop.removeCall({
			removeId: call.id,
			reserveCall: reserveCall ? createCallObject(reserveCall) : null,
		});
	};

	const createSession = (sip, session) =>
		session && {
			...session,
			getLocalMedia: () => [],
			getPeerMedia: () => [],
			answer: async () => sip.answer(session.id),
		};

	const createSipPhone = (debug) => {
		const sip = desktop.createSipClient({
			debug,
		});
		let registered = false;
		const handlers = {
			registered: [],
			unregistered: [],
			newSession: [],
		};
		const notify = (event, value) => {
			for (const handler of handlers[event]) handler(value);
		};

		sip.onRegistered(() => {
			registered = true;
			notify('registered');
		});
		sip.onUnregistered(() => {
			registered = false;
			notify('unregistered');
		});
		sip.onNewSession((session) =>
			notify('newSession', createSession(sip, session)),
		);

		return {
			type: 'sip',
			on: (event, handler) => {
				handlers[event]?.push(handler);
			},
			off: () => {},
			register: (config) => sip.register(toPlain(config)),
			unregister: () => {
				registered = false;
				return sip.unregister();
			},
			destroy: () => sip.destroy(),
			isRegistered: () => registered,
			setAudioProcessing: () => {},
			callOption: async (request) => request,
			call: ({ destination }) =>
				sip.call({
					destination,
				}),
			sipSessionByCallId: (id) => createSession(sip, sip.findSession(id)),
			sipSessionBySipId: (id) => createSession(sip, sip.findSession(id)),
		};
	};

	const dropPhone = async (cli) => {
		if (!cli.phone) return;
		if (cli.phone.type === 'webrtc') WebPhone = cli.phone.constructor;
		await cli.phone.unregister();
		if (cli.phone.destroy) await cli.phone.destroy();
		cli.phone = null;
	};

	const useNativePhone = async (cli, { timeoutSIP, codecs, debugMode }) => {
		await dropPhone(cli);
		const phone = createSipPhone(debugMode);
		const device = await cli.deviceConfig('sip');

		cli.phone = phone;
		phone.on('newSession', (session) => cli.onNewCallSession(session));
		phone.on('registered', () => cli.emit('phone_registered', true));

		await phone.register({
			register_sec: timeoutSIP,
			codecs,
			...device,
		});
	};

	const useWebPhone = async (cli) => {
		if (cli.phone && cli.phone.type !== 'sip') return;
		await dropPhone(cli);
		if (!WebPhone) {
			console.warn('[desktop] no web phone to switch to');
			return;
		}

		const phone = cli.connectionInfo?.b2bua
			? new WebPhone(cli)
			: new WebPhone('electron', true);
		await cli.registerCallClient(phone);
	};

	const changeSip = async (settings) => {
		const { cli } = window;
		if (!cli || !settings) return;

		const isChecked = await desktop.isSipChecked();
		cli.emit('phone_registered', false);
		await (settings.isSIP && isChecked === true
			? useNativePhone(cli, settings)
			: useWebPhone(cli));
	};

	const applySip = (settings) =>
		changeSip(settings).catch((error) =>
			console.error('[desktop] cannot switch the phone', error),
		);

	const dispatchStatus = {
		pause: 'features/status/SET_AGENT_PAUSE_STATUS',
		online: 'features/status/SET_AGENT_WAITING_STATUS',
		offline: 'features/status/AGENT_LOGOUT',
	};

	const dispatchCallAction = {
		answer: 'features/call/ANSWER',
		reject: 'features/call/HANGUP',
		hold: 'features/call/TOGGLE_HOLD',
		mute: 'features/call/TOGGLE_MUTE',
	};

	store.subscribe(({ type, payload }, state) => {
		switch (type) {
			case 'features/status/SET_AGENT_INSTANCE':
				desktop.setStatus(payload.status);
				break;
			case 'features/call/SET_CALL_LIST': {
				const call = getActiveCall(payload);
				if (call) showCall(call);
				break;
			}
			case 'features/call/ADD_CALL':
				showCall(payload);
				break;
			case 'features/call/REMOVE_CALL':
				if (payload.id) removeCall(payload, state.features.call.callList);
				break;
			default:
		}
	});

	store.subscribeAction(({ type, payload }, state) => {
		switch (type) {
			case 'features/call/HOLD_OTHER_CALLS':
				showCall(payload, !payload._isOpenedLink);
				payload._isOpenedLink = true;
				break;
			case 'features/call/TOGGLE_MUTE':
			case 'features/call/TOGGLE_HOLD':
				updateCall(payload?.callId, state, type);
				break;
			case 'features/call/HANDLE_CALL_END':
				updateCall(payload?.id, state, type);
				break;
			case 'features/chat/HANDLE_INVITE_ACTION':
				openedChat = toPlain({
					id: payload.chat.id,
					variables: payload.chat.variables,
				});
				break;
			case 'features/chat/active/REMOVE_CHAT':
				openedChat = null;
				break;
			case 'features/chat/ACCEPT':
				if (openedChat) desktop.openChatLink(openedChat);
				break;
			case 'workspace/CLOSE_SESSION':
				desktop.destroyNotification();
				break;
			case 'features/globals/OPEN_DISCONNECT_POPUP':
				desktop.destroyNotification();
				desktop.openDisconnectPopup();
				break;
			case 'features/globals/CLOSE_DISCONNECT_POPUP':
				desktop.closeDisconnectPopup();
				break;
			case 'features/status/SUBSCRIBE_STATUS':
				applySip(desktop.getSipSettings());
				break;
			default:
		}
	});

	desktop.onChangeStatus((status) => {
		const action = dispatchStatus[status];
		if (action) store.dispatch(action);
	});
	desktop.onCallAction(({ id, action }) => {
		const type = dispatchCallAction[action];
		if (type)
			store.dispatch(type, {
				callId: id,
			});
	});
	desktop.onChangeSip(applySip);
	desktop.onMakeCall((destination) =>
		window.cli?.call({
			destination,
		}),
	);
}

module.exports = {
	connectWorkspace,
};
