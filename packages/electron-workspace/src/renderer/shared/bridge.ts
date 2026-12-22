type DesktopBridge = {
	lang?: string | null;
};

declare global {
	interface Window {
		webitelDesktop?: DesktopBridge;
	}
}

export function getDesktopBridge<T = unknown>() {
	return window.webitelDesktop as (DesktopBridge & T) | undefined;
}
