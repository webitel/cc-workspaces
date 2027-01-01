const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

export const stripBidiControls = (value?: string | null): string =>
	(value ?? '').replace(BIDI_CONTROLS, '');
