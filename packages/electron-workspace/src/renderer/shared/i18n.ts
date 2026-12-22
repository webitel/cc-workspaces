import { createI18n } from 'vue-i18n';
import { getDesktopBridge } from './bridge';

export type Locale = 'en' | 'ru' | 'uk';

function detectLocale(): Locale {
	const stored = getDesktopBridge()?.lang;
	if (stored === 'ru' || stored === 'uk' || stored === 'en') return stored;
	return 'en';
}

export function createWindowI18n(
	messages: Partial<Record<Locale, Record<string, string>>> = {},
) {
	return createI18n({
		legacy: false,
		locale: detectLocale(),
		fallbackLocale: 'en',
		messages,
	});
}
