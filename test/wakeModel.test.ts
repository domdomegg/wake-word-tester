import {readdirSync, readFileSync} from 'node:fs';
import {expect, test} from 'vitest';
import {WakeModel} from '../src/lib/wakeModel';
import {builtInModels, speechModel} from '../src/lib/models';

const features = new Int8Array(readFileSync('test/fixtures/features.bin'));
const answers = JSON.parse(readFileSync('test/fixtures/answers.json', 'utf8')) as Record<string, number[]>;

test.each(Object.keys(answers))('%s gives exactly the same answers as TensorFlow Lite', (file) => {
	const model = new WakeModel(new Uint8Array(readFileSync(`public/models/${file}`)));
	const run = () => answers[file].map((_, i) => Math.round(model.predict([...features.subarray(i * model.stride * 40, (i + 1) * model.stride * 40)]) * 256));
	expect(run()).toEqual(answers[file]);

	// It carries memory from one answer to the next, which a reset has to clear
	model.reset();
	expect(run()).toEqual(answers[file]);
});

test('every model on the page is there, and has stored answers', () => {
	const files = [...builtInModels, speechModel].map(({file}) => file).sort();
	expect(readdirSync('public/models').filter((file) => file.endsWith('.tflite')).sort()).toEqual(files);
	expect(Object.keys(answers).sort()).toEqual(files);
});

test('refuses a file that isn\'t a model', () => {
	expect(() => new WakeModel(new TextEncoder().encode('nonsense here'))).toThrow();
});
