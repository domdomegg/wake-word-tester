import {expect, test} from 'vitest';
import {createTranslate, languageOptions, pickLanguage} from '../src/i18n';
import {phrases} from '../src/i18n/phrases';
import {en, translations} from '../src/i18n/translations';

const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

test.each(Object.keys(translations))('%s has a phrase, and every line with the same blanks', (language) => {
	expect(phrases[language]).toBeTruthy();
	expect(Object.keys(translations[language]).sort()).toEqual(Object.keys(en).sort());
	for (const [key, text] of Object.entries(translations[language])) {
		expect(text.trim(), key).not.toBe('');
		expect(blanks(text), key).toEqual(blanks(en[key as keyof typeof en]));
	}
});

test('picks the first of the browser\'s languages it knows', () => {
	expect(pickLanguage(['pl-PL', 'en'])).toBe('pl');
	expect(pickLanguage(['xx', 'nl'])).toBe('nl');
	expect(pickLanguage(['zh-TW'])).toBe('zh-Hant');
	expect(pickLanguage(['zh-CN'])).toBe('zh-Hans');
	expect(pickLanguage(['nn-NO'])).toBe('nb');
	expect(pickLanguage([])).toBe('en');
});

test('uses English for lines in a language that only has a phrase', () => {
	expect(phrases.ta).toBeTruthy();
	expect(createTranslate('ta')('title')).toBe(en.title);
	expect(languageOptions()).toHaveLength(Object.keys(phrases).length);
});
