import {readFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {expect, test} from 'vitest';
import {openModels} from '../src/lib/openModel';

const model = readFileSync('public/models/alexa.tflite');
const settings = Buffer.from(JSON.stringify({wake_word: 'Alexa (mine)', model: 'alexa.tflite', micro: {probability_cutoff: 0.9, sliding_window_size: 5}}));

const zip = (files: Record<string, Uint8Array>, {packed = true, encrypted = false} = {}) => {
	const bodies: Buffer[] = [];
	const entries: Buffer[] = [];
	let at = 0;
	for (const [name, data] of Object.entries(files)) {
		const body = packed ? deflateRawSync(data) : Buffer.from(data);
		const common = Buffer.alloc(26);
		common.writeUInt16LE(20, 0);
		common.writeUInt16LE(encrypted ? 1 : 0, 2);
		common.writeUInt16LE(packed ? 8 : 0, 4);
		common.writeUInt32LE(body.length, 14);
		common.writeUInt32LE(data.length, 18);
		common.writeUInt16LE(name.length, 22);
		const local = Buffer.concat([Buffer.from('PK\u0003\u0004'), common, Buffer.from(name), body]);
		const position = Buffer.alloc(14);
		position.writeUInt32LE(at, 10);
		entries.push(Buffer.concat([Buffer.from('PK\u0001\u0002\u0014\u0000'), common, position, Buffer.from(name)]));
		bodies.push(local);
		at += local.length;
	}

	const directory = Buffer.concat(entries);
	const end = Buffer.alloc(22);
	end.write('PK\u0005\u0006');
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(directory.length, 12);
	end.writeUInt32LE(at, 16);
	return Buffer.concat([...bodies, directory, end]);
};

const open = async (...files: [string, Uint8Array][]) => {
	const {opened, problems} = await openModels(files.map(([name, data]) => new File([new Uint8Array(data)], name)));
	return {
		opened: opened.map(({name, wakeWord, zip: from, detector}) => ({
			name, wakeWord, from, cutoff: detector.cutoff,
		})),
		problems: problems.map(({problem}) => problem.key),
	};
};

test.each([true, false])('opens a zip with folders and other files in it (compressed: %s)', async (packed) => {
	const file = zip({
		'readme.txt': Buffer.from('hi'), 'model/alexa.tflite': model, 'model/alexa.json': settings, '__MACOSX/model/._alexa.tflite': Buffer.from('x'),
	}, {packed});
	expect(await open(['mine.zip', file])).toEqual({
		opened: [{
			name: 'alexa', wakeWord: 'Alexa', from: 'mine.zip', cutoff: 230,
		}],
		problems: [],
	});
});

test('opens loose files, with or without settings', async () => {
	expect((await open(['alexa.tflite', model], ['alexa.json', settings])).opened).toMatchObject([{wakeWord: 'Alexa'}]);
	expect((await open(['alexa.tflite', model])).opened).toMatchObject([{wakeWord: 'Okay Nabu', cutoff: 230}]);
});

test.each([
	['noModel', 'a.zip', zip({'readme.txt': Buffer.from('hi')})],
	['password', 'a.zip', zip({'a.tflite': model}, {encrypted: true})],
	['damaged', 'a.zip', zip({'a.tflite': model}).subarray(0, 5000)],
	['tooBig', 'a.zip', zip({'a.tflite': Buffer.alloc(6_000_000)})],
	['badSettings', 'a.zip', zip({'a.tflite': model, 'a.json': Buffer.from('{"micro": {"probability_cutoff": 7}}')})],
	['notModel', 'a.tflite', Buffer.from('nonsense here')],
	['notModel', 'a.png', Buffer.from('nonsense here')],
] as const)('explains the problem: %s in %s', async (problem, name, data) => {
	expect(await open([name, data])).toEqual({opened: [], problems: [problem]});
});
