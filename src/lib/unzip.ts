import {FileProblem} from './fileProblem';

export type NamedFile = {name: string; data: Uint8Array};

const MAX_SIZE = 5_000_000;

const inflate = async (data: Uint8Array<ArrayBuffer>) => {
	const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
	const parts: Uint8Array<ArrayBuffer>[] = [];
	let size = 0;
	// Reading in order, so it can stop early if it's far bigger than it claims
	/* eslint-disable no-await-in-loop */
	for (;;) {
		const {done, value} = await reader.read();
		if (done) {
			return new Uint8Array(await new Blob(parts).arrayBuffer());
		}

		size += value.length;
		if (size > MAX_SIZE) {
			void reader.cancel();
			throw new FileProblem('tooBig');
		}

		parts.push(value);
	}
	/* eslint-enable no-await-in-loop */
};

/** Gets the models and settings out of a zip, wherever they are in it. Anything else, such as recordings, isn't read. */
export const unzipModels = async (zip: Uint8Array): Promise<NamedFile[]> => {
	const view = new DataView(zip.buffer, zip.byteOffset, zip.length);
	const short = (at: number) => view.getUint16(at, true);
	const long = (at: number) => view.getUint32(at, true);
	const found: NamedFile[] = [];

	try {
		let end = zip.length - 22;
		while (long(end) !== 0x06_05_4b_50) {
			end -= 1;
		}

		let entry = long(end + 16);
		for (let left = short(end + 10); left > 0; left -= 1) {
			if (long(entry) !== 0x02_01_4b_50) {
				throw new FileProblem('damaged');
			}

			const encrypted = short(entry + 8) % 2 === 1;
			const method = short(entry + 10);
			const packedSize = long(entry + 20);
			const size = long(entry + 24);
			const nameLength = short(entry + 28);
			const start = long(entry + 42);
			const name = new TextDecoder().decode(zip.subarray(entry + 46, entry + 46 + nameLength));
			entry += 46 + nameLength + short(entry + 30) + short(entry + 32);

			const wanted = /\.(tflite|json)$/i.test(name) && !/(^|\/)(__MACOSX\/|\._)/.test(name);
			if (!wanted || (size > MAX_SIZE && /\.json$/i.test(name))) {
				continue;
			}

			if (encrypted) {
				throw new FileProblem('password');
			}

			if (size > MAX_SIZE) {
				throw new FileProblem('tooBig');
			}

			const dataStart = start + 30 + short(start + 26) + short(start + 28);
			const packed = zip.slice(dataStart, dataStart + packedSize);
			if (method !== 0 && method !== 8) {
				throw new FileProblem('damaged');
			}

			// eslint-disable-next-line no-await-in-loop
			const data = method === 8 ? await inflate(packed) : packed;
			if (data.length !== size) {
				throw new FileProblem('damaged');
			}

			found.push({name, data});
		}
	} catch (error) {
		throw error instanceof FileProblem ? error : new FileProblem('damaged');
	}

	return found;
};
