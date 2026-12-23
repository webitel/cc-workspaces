const createSipClient = (SipClient, { debug }) => {
	const client = new SipClient({
		debug,
	});
	const toSession = (session) =>
		session?.id
			? {
					id: session.id,
					callId: session.callId,
				}
			: null;

	return {
		register: (config) => client.register(config),
		unregister: () => client.unregister(),
		destroy: async () => {
			await client.destroy();
		},
		call: (request) => client.call(request),
		findSession: (id) => toSession(client.sipSessionBySipId(id)),
		answer: (id) => client.sipSessionBySipId(id)?.answer({}),
		onNewSession: (handler) =>
			client.on('newSession', (session) => handler(toSession(session))),
		onRegistered: (handler) => client.on('registered', () => handler()),
		onUnregistered: (handler) => client.on('unregistered', () => handler()),
	};
};

const createWorkspaceBridge = ({ ipcRenderer, SipClient, getConfig }) => {
	const send = (channel) => (data) => ipcRenderer.send(channel, data);
	const signal = (channel) => () => ipcRenderer.send(channel);
	const subscribe = (channel) => (handler) => {
		ipcRenderer.on(channel, (_event, data) => handler(data));
	};

	return {
		getSipSettings: () => {
			const config = getConfig();

			return config
				? {
						isSIP: config.useSIP,
						timeoutSIP: config.timeoutSIP,
						codecs: config.codecs,
						debugMode: config.debugMode,
					}
				: null;
		},
		isSipChecked: () => ipcRenderer.invoke('sip_checked'),
		createSipClient: (options) => createSipClient(SipClient, options),

		setStatus: send('update-tray'),
		showCall: send('set-acive-call'),
		updateCall: send('update-acive-call'),
		removeCall: send('remove-call-info'),
		openChatLink: send('set-acive-chat'),
		destroyNotification: signal('destroy-notification-window'),
		openDisconnectPopup: signal('open-disconnect-popup'),
		closeDisconnectPopup: signal('hide-disconnect-popup'),

		onChangeStatus: subscribe('change-status'),
		onCallAction: subscribe('call-action'),
		onChangeSip: subscribe('change-SIP'),
		onMakeCall: subscribe('make-call'),
	};
};

module.exports = {
	createWorkspaceBridge,
};
