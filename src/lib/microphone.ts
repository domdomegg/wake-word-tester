import {createResampler} from './resampler';

/** Runs in the audio thread, and passes on the sound every 20 ms. */
export const processor = `registerProcessor('tap', class extends AudioWorkletProcessor {
	constructor() {
		super();
		this.size = Math.round(sampleRate / 50);
		this.block = new Float32Array(this.size);
		this.filled = 0;
	}

	process([input]) {
		for (const sample of input[0] ?? []) {
			this.block[this.filled++] = sample;
			if (this.filled === this.size) {
				this.port.postMessage(this.block, [this.block.buffer]);
				// The old block is empty once it's been handed over
				this.block = new Float32Array(this.size);
				this.filled = 0;
			}
		}

		return true;
	}
});`;

/** Starts the microphone, and gives its sound at 16 kHz. Returns how to stop it. */
export const startMicrophone = async (onSound: (samples: Float32Array) => void, onLost: () => void) => {
	const context = new AudioContext();
	const resumed = context.resume();
	let stream: MediaStream | undefined;
	let stopped = false;

	const stop = () => {
		stopped = true;
		stream?.getTracks().forEach((track) => {
			track.stop();
		});
		if (context.state !== 'closed') {
			void context.close();
		}
	};

	try {
		// The browser's own clean-up is off, because it changes what the models hear
		stream = await navigator.mediaDevices.getUserMedia({
			audio: {
				channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false,
			},
		});
		await resumed;

		const url = URL.createObjectURL(new Blob([processor], {type: 'text/javascript'}));
		await context.audioWorklet.addModule(url);
		URL.revokeObjectURL(url);

		const resample = createResampler(context.sampleRate);
		const node = new AudioWorkletNode(context, 'tap', {numberOfOutputs: 0});
		node.port.onmessage = ({data}: MessageEvent<Float32Array>) => {
			if (!stopped) {
				onSound(resample(data));
			}
		};

		context.createMediaStreamSource(stream).connect(node);
	} catch (error) {
		stop();
		throw error;
	}

	const lost = () => {
		if (!stopped) {
			stop();
			onLost();
		}
	};

	stream.getAudioTracks()[0].onended = lost;
	context.onstatechange = () => {
		if (context.state !== 'running') {
			lost();
		}
	};

	// Keeps the screen on while listening, where the browser can
	const wakeLock = await navigator.wakeLock?.request('screen').catch(() => undefined);
	return () => {
		stop();
		void wakeLock?.release();
	};
};
