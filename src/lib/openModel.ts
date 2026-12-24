import {Detector} from './detector';
import {FileProblem} from './fileProblem';
import {type NamedFile, unzipModels} from './unzip';

export type OpenedModel = {
	name: string;
	wakeWord: string;
	hasSettings: boolean;
	/** The zip it came from, if any. */
	zip?: string;
	detector: Detector;
};

const MAX_FILE_SIZE = 200_000_000;

const baseName = (path: string) => path.split(/[\\/]/).pop()!;
const stem = (path: string) => baseName(path).replace(/\.[^.]*$/, '').toLowerCase();
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** A model's .json, or null if that isn't what this file is. */
const readSettings = ({data}: NamedFile): (Record<string, unknown> & {micro: Record<string, unknown>}) | null => {
	try {
		const settings: unknown = JSON.parse(new TextDecoder().decode(data));
		return isRecord(settings) && isRecord(settings.micro) ? {...settings, micro: settings.micro} : null;
	} catch {
		return null;
	}
};

const createModel = (model: NamedFile, files: NamedFile[], onlyModel: boolean): OpenedModel => {
	const candidates = files.filter(({name}) => /\.json$/i.test(name)).map((file) => ({name: file.name, settings: readSettings(file)}));
	const match = candidates.find(({settings}) => typeof settings?.model === 'string' && baseName(settings.model) === baseName(model.name))
		?? candidates.find(({name}) => stem(name) === stem(model.name))
		?? (onlyModel ? candidates.find(({settings}) => settings) : undefined);
	if (match && !match.settings) {
		throw new FileProblem('badSettings');
	}

	const cutoff = match?.settings?.micro.probability_cutoff ?? 0.9;
	const windowSize = match?.settings?.micro.sliding_window_size ?? 5;
	if (typeof cutoff !== 'number' || !(cutoff > 0 && cutoff <= 1) || typeof windowSize !== 'number' || !Number.isInteger(windowSize) || windowSize < 1 || windowSize > 100) {
		throw new FileProblem('badSettings');
	}

	const wakeWord = match?.settings?.wake_word;
	let detector;
	try {
		detector = new Detector(model.data, cutoff, windowSize);
	} catch {
		throw new FileProblem('notModel');
	}

	return {
		name: baseName(model.name).replace(/\.tflite$/i, ''),
		// "Okay Nabu (improved)" is said "Okay Nabu"
		wakeWord: typeof wakeWord === 'string' && wakeWord ? wakeWord.replace(/\s*\(.*\)$/, '') : 'Okay Nabu',
		hasSettings: Boolean(match),
		detector,
	};
};

const createModels = (files: NamedFile[]) => {
	const models = files.filter(({name}) => /\.tflite$/i.test(name));
	if (!models.length) {
		throw new FileProblem('noModel');
	}

	return models.map((model) => createModel(model, files, models.length === 1));
};

/** Opens models from zips, or from loose .tflite and .json files. */
export const openModels = async (chosen: File[]) => {
	const opened: OpenedModel[] = [];
	const problems: {file: string; problem: FileProblem}[] = [];
	const attempt = async (file: string, open: () => Promise<OpenedModel[]>) => {
		try {
			opened.push(...await open());
		} catch (error) {
			problems.push({file, problem: error instanceof FileProblem ? error : new FileProblem('notModel')});
		}
	};

	const loose: NamedFile[] = [];
	await Promise.all(chosen.map(async (file) => attempt(file.name, async () => {
		if (file.size > MAX_FILE_SIZE) {
			throw new FileProblem('tooBig');
		}

		const data = new Uint8Array(await file.arrayBuffer());
		if (data[0] === 0x50 && data[1] === 0x4b) {
			return createModels(await unzipModels(data)).map((model) => ({...model, zip: file.name}));
		}

		if (!/\.(tflite|json)$/i.test(file.name)) {
			throw new FileProblem('notModel');
		}

		loose.push({name: file.name, data});
		return [];
	})));

	if (loose.length) {
		await attempt(loose.map(({name}) => name).join(', '), async () => createModels(loose));
	}

	return {opened, problems};
};
