import {readFileSync} from 'node:fs';
import {expect, test} from 'vitest';
import {FeatureStream} from '../src/lib/features';

const tone = Float32Array.from({length: 16_000}, (_, i) => Math.sin(i * 0.4) * 0.3);
const create = async () => FeatureStream.create(new Uint8Array(readFileSync('public/features.wasm')));

test('gives a row of 40 features every 10 ms, however the sound is split up', async () => {
	const whole = (await create()).push(tone);
	expect(whole.length).toBeGreaterThan(95);
	expect(whole.every((row) => row.length === 40)).toBe(true);

	const stream = await create();
	const pieces = [];
	for (let i = 0; i < tone.length; i += 128) {
		pieces.push(...stream.push(tone.subarray(i, i + 128)));
	}

	expect(pieces).toEqual(whole);
	stream.reset();
	expect(stream.push(tone)).toEqual(whole);
});
