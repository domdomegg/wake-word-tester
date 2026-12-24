import {
	useCallback, useEffect, useRef, useState,
} from 'react';
import type {TextKey} from '../i18n/translations';
import {Detector} from './detector';
import {FeatureStream} from './features';
import {startMicrophone} from './microphone';
import {builtInModels, type ModelInfo, speechModel} from './models';
import type {OpenedModel} from './openModel';

export type Model = Pick<ModelInfo, 'id' | 'name' | 'nameKey' | 'wakeWord'> & {
	description: TextKey;
	/** The zip an opened model came from. */
	zip?: string;
	detector: Detector;
	selected: boolean;
	count: number;
	level: number;
	/** When it last woke, to light it up for a moment. */
	wokeAt: number;
};

export type Status = 'loading' | 'ready' | 'starting' | 'listening';

type Engine = {features: FeatureStream; speech: Detector};

const LIT_FOR_MS = 900;

const download = async (path: string) => {
	const response = await fetch(path);
	if (!response.ok) {
		throw new Error(`${path}: ${response.status}`);
	}

	return new Uint8Array(await response.arrayBuffer());
};

const microphoneProblem = (error: unknown): TextKey => {
	const name = error instanceof Error ? error.name : '';
	if (name === 'NotAllowedError') {
		return 'micBlocked';
	}

	return name === 'NotFoundError' ? 'micNone' : 'micFail';
};

/** Loads the models, and runs the chosen ones on the microphone. */
export const useListener = () => {
	const [models, setModels] = useState<Model[]>([]);
	const [status, setStatus] = useState<Status>('loading');
	const [problem, setProblem] = useState<TextKey>();
	const engine = useRef<Engine>(undefined);
	const stopMicrophone = useRef<() => void>(undefined);

	// The sound arrives outside React, so this is the real list, and the state is a copy to draw
	const current = useRef<Model[]>([]);
	const update = useCallback((change: (model: Model) => Partial<Model>) => {
		current.current = current.current.map((model) => ({...model, ...change(model)}));
		setModels(current.current);
	}, []);

	useEffect(() => {
		let cancelled = false;
		const load = async () => {
			const [wasm, speech, ...files] = await Promise.all(['features.wasm', ...[speechModel, ...builtInModels].map(({file}) => `models/${file}`)].map(download));
			const features = await FeatureStream.create(wasm);
			const loaded = builtInModels.map((info, i): Model => ({
				...info, detector: new Detector(files[i], info.cutoff, info.windowSize), selected: Boolean(info.selected), count: 0, level: 0, wokeAt: 0,
			}));
			if (!cancelled) {
				engine.current = {features, speech: new Detector(speech, speechModel.cutoff, speechModel.windowSize)};
				current.current = loaded;
				setModels(loaded);
				setStatus('ready');
			}
		};

		load().catch(() => {
			if (!cancelled) {
				setProblem('loadFail');
			}
		});
		return () => {
			cancelled = true;
			stopMicrophone.current?.();
		};
	}, []);

	const onSound = useCallback((samples: Float32Array) => {
		const {features, speech} = engine.current!;
		const woken = new Set<string>();
		for (const row of features.push(samples)) {
			speech.hear(row);
			for (const {id, detector, selected} of current.current) {
				if (selected && detector.hear(row) && speech.overCutoff && detector.wakes()) {
					woken.add(id);
				}
			}
		}

		const now = Date.now();
		update(({id, detector, count, wokeAt}) => ({
			level: detector.level,
			count: woken.has(id) ? count + 1 : count,
			wokeAt: woken.has(id) || now - wokeAt < LIT_FOR_MS ? Math.max(wokeAt, woken.has(id) ? now : 0) : 0,
		}));
	}, [update]);

	const stop = useCallback(() => {
		stopMicrophone.current?.();
		stopMicrophone.current = undefined;
		update(() => ({level: 0, wokeAt: 0}));
		setStatus('ready');
	}, [update]);

	const start = useCallback(async () => {
		// Browsers hide the microphone from pages that aren't on https
		if (!window.isSecureContext) {
			setProblem('micHttps');
			return;
		}

		setStatus('starting');
		setProblem(undefined);
		const {features, speech} = engine.current!;
		features.reset();
		[speech, ...current.current.map(({detector}) => detector)].forEach((detector) => {
			detector.reset();
		});
		try {
			stopMicrophone.current = await startMicrophone(onSound, () => {
				stop();
				setProblem('micLost');
			});
			setStatus('listening');
		} catch (error) {
			setProblem(microphoneProblem(error));
			setStatus('ready');
		}
	}, [onSound, stop]);

	const toggle = useCallback((id: string) => {
		update((model) => {
			if (model.id !== id) {
				return {};
			}

			model.detector.reset();
			return {selected: !model.selected, level: 0};
		});
	}, [update]);

	const resetCounts = useCallback(() => {
		update(() => ({count: 0}));
	}, [update]);

	const add = useCallback((opened: OpenedModel[]) => {
		current.current = [...current.current, ...opened.map(({name, wakeWord, hasSettings, zip, detector}, i): Model => {
			const source = zip ? 'byFile' : 'byYours';
			return {
				id: `own-${current.current.length + i}`,
				name,
				wakeWord,
				description: hasSettings ? source : 'noSettings',
				...(zip ? {zip} : {}),
				detector,
				selected: true,
				count: 0,
				level: 0,
				wokeAt: 0,
			};
		})];
		setModels(current.current);
	}, []);

	return {
		models, status, problem, start, stop, toggle, resetCounts, add,
	};
};
