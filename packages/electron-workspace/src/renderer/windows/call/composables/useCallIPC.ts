import { getDesktopBridge } from '../../../shared/bridge';

export type CallPayload = {
	id?: string | number;
	displayName?: string;
	displayNumber?: string;
	queueName?: string;
	showNumber?: boolean;
	answered?: boolean;
	answeredAt?: number;
	duration?: number;
	allowAnswer?: boolean;
	isHold?: boolean;
	muted?: boolean;
	state?: string;
	action?: string;
	variables?: Record<string, string>;
};

export type CallAction = 'answer' | 'reject' | 'hold' | 'mute';

type CallBridge = {
	sendCallAction: (action: CallAction) => void;
	collapseWindow: () => void;
	toggleDevTools: () => void;
	onShowCall: (handler: (call: CallPayload) => void) => () => void;
	onDestroyNotification: (handler: () => void) => () => void;
};

const bridge = getDesktopBridge<CallBridge>();

export function sendCallAction(action: CallAction) {
	bridge?.sendCallAction(action);
}

export function collapseWindow() {
	bridge?.collapseWindow();
}

export function toggleDevTools() {
	bridge?.toggleDevTools();
}

export function onShowCall(handler: (call: CallPayload) => void) {
	return bridge?.onShowCall(handler) ?? (() => {});
}

export function onDestroyNotification(handler: () => void) {
	return bridge?.onDestroyNotification(handler) ?? (() => {});
}
