import type {TextKey} from '../i18n/translations';

export type ModelInfo = {
	id: string;
	file: string;
	/** Its name, unless `nameKey` says to translate it. */
	name: string;
	nameKey?: TextKey;
	wakeWord: string;
	description: TextKey;
	cutoff: number;
	windowSize: number;
	selected?: boolean;
};

/**
 * Cut-offs are the ones the Voice PE uses at its default sensitivity, which aren't always the ones in the model's own file.
 */
export const builtInModels: ModelInfo[] = [
	{
		id: 'okay_nabu_pe',
		file: 'okay_nabu_20241226.3.tflite',
		name: 'Default Okay Nabu',
		nameKey: 'default',
		wakeWord: 'Okay Nabu',
		description: 'byDefault',
		cutoff: 0.85,
		windowSize: 5,
		selected: true,
	},
	{
		id: 'domdomegg_nabu',
		file: 'domdomegg_nabu.tflite',
		name: 'domdomegg-nabu',
		wakeWord: 'Okay Nabu',
		description: 'byDomdomegg',
		cutoff: 0.8,
		windowSize: 5,
		selected: true,
	},
	{
		id: 'alexa',
		file: 'alexa.tflite',
		name: 'Alexa',
		wakeWord: 'Alexa',
		description: 'byEsphome',
		cutoff: 0.9,
		windowSize: 5,
	},
	{
		id: 'hey_jarvis',
		file: 'hey_jarvis.tflite',
		name: 'Hey Jarvis',
		wakeWord: 'Hey Jarvis',
		description: 'byEsphome',
		cutoff: 0.97,
		windowSize: 5,
	},
	{
		id: 'hey_mycroft',
		file: 'hey_mycroft.tflite',
		name: 'Hey Mycroft',
		wakeWord: 'Hey Mycroft',
		description: 'byEsphome',
		cutoff: 0.99,
		windowSize: 5,
	},
	{
		id: 'okay_computer',
		file: 'okay_computer.tflite',
		name: 'Okay Computer',
		wakeWord: 'Okay Computer',
		description: 'byExperimental',
		cutoff: 0.97,
		windowSize: 5,
	},
	{
		id: 'hey_home_assistant',
		file: 'hey_home_assistant.tflite',
		name: 'Hey Home Assistant',
		wakeWord: 'Hey Home Assistant',
		description: 'byExperimental',
		cutoff: 0.97,
		windowSize: 5,
	},
	{
		id: 'choo_choo_homie',
		file: 'choo_choo_homie.tflite',
		name: 'Choo Choo Homie',
		wakeWord: 'Choo Choo Homie',
		description: 'byExperimental',
		cutoff: 0.97,
		windowSize: 5,
	},
	{
		id: 'hey_peppa_pig',
		file: 'hey_peppa_pig.tflite',
		name: 'Hey Peppa Pig',
		wakeWord: 'Hey Peppa Pig',
		description: 'byExperimental',
		cutoff: 0.97,
		windowSize: 5,
	},
];

/** Listens for speech in general. The Voice PE ignores a wake unless this hears speech too. */
export const speechModel = {file: 'vad.tflite', cutoff: 0.5, windowSize: 5};
