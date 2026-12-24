import {runInNewContext} from 'node:vm';
import {expect, test} from 'vitest';
import {processor} from '../src/lib/microphone';
import {createResampler} from '../src/lib/resampler';

type Processor = {process: (inputs: Float32Array[][]) => boolean};

test('the audio thread passes on all the sound, in 20 ms blocks', () => {
	const received: Float32Array[] = [];
	let Tap: (new () => Processor) | undefined;
	runInNewContext(processor, {
		Float32Array,
		sampleRate: 48_000,
		// Hands the memory over, like the browser does
		AudioWorkletProcessor: class {
			port = {
				postMessage(block: Float32Array, transfer: ArrayBuffer[]) {
					received.push(structuredClone(block, {transfer}));
				},
			};
		},
		registerProcessor(_: string, created: new () => Processor) {
			Tap = created;
		},
	});

	const tap = new Tap!();
	const sound = Float32Array.from({length: 48_000}, (_, i) => Math.fround(i / 48_000));
	for (let i = 0; i < sound.length; i += 128) {
		expect(tap.process([[sound.subarray(i, i + 128)]])).toBe(true);
	}

	expect(tap.process([[]])).toBe(true);
	expect(received.map(({length}) => length)).toEqual(Array.from({length: 50}, () => 960));
	expect(received.flatMap((block) => [...block])).toEqual([...sound]);
});

test.each([44_100, 48_000])('turns %i Hz into 16 kHz without changing the pitch', (rate) => {
	const resample = createResampler(rate);
	const output: number[] = [];
	for (let start = 0; start < rate; start += rate / 50) {
		output.push(...resample(Float32Array.from({length: rate / 50}, (_, i) => Math.sin(((start + i) / rate) * 2 * Math.PI * 440))));
	}

	expect(output.length).toBeGreaterThan(15_900);
	for (let i = 200; i < 15_800; i++) {
		expect(output[i]).toBeCloseTo(Math.sin((i / 16_000) * 2 * Math.PI * 440), 2);
	}
});
