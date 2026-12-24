import {phrases} from './phrases';
import {en, type TextKey, translations} from './translations';

export type Translate = (key: TextKey, values?: Record<string, string>) => string;

export const createTranslate = (language: string): Translate => (key, values = {}) => (translations[language] ?? en)[key]
	.replace(/\{(\w+)\}/g, (blank, name: string) => values[name] ?? blank);

/** The first of the browser's languages that there's a phrase for. */
export const pickLanguage = (preferred: readonly string[]) => {
	for (const tag of preferred) {
		let language = tag.toLowerCase().split('-')[0];
		if (language === 'zh') {
			language = /hant|tw|hk|mo/i.test(tag) ? 'zh-Hant' : 'zh-Hans';
		} else if (['no', 'nn'].includes(language)) {
			language = 'nb';
		}

		if (language in phrases) {
			return language;
		}
	}

	return 'en';
};

/** Every language, by its own name for itself. */
export const languageOptions = () => Object.keys(phrases).map((code) => {
	const name = new Intl.DisplayNames([code], {type: 'language'}).of(code) ?? code;
	return {code, name: name.charAt(0).toLocaleUpperCase(code) + name.slice(1)};
}).sort((a, b) => a.name.localeCompare(b.name, 'en'));
