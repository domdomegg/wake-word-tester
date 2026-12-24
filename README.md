# wake-word-tester [(view live)](https://adamjones.me/wake-word-tester/)

Try wake words for Home Assistant in your browser, and see which one hears you best.

It shows you what to say in your language, and counts how often each model wakes. You can compare the Okay Nabu that comes with the [Voice Preview Edition](https://www.home-assistant.io/voice-pe/) with [domdomegg-nabu](https://github.com/domdomegg/domdomegg-nabu), try other wake words, or open your own microWakeWord model.

![The tester listening, with a count for each Okay Nabu model](screenshot.png)

To use one of these at home, see [Wake word library](https://github.com/domdomegg/wake-word-library).

## How it works

Everything runs in your browser, and your voice never leaves it. The page can't contact any other server.

- [`features.wasm`](wasm) turns sound into the features the models take. It's the same code as the Voice PE uses.
- [`wakeModel.ts`](src/lib/wakeModel.ts) runs the models. It gives exactly the same answers as TensorFlow Lite, which the [tests](test/wakeModel.test.ts) check. It only supports the operations wake word models use.
- [`detector.ts`](src/lib/detector.ts) decides when a model has woken, with the Voice PE's cut-offs, averaging and speech check.

Your microphone isn't a Voice PE's, so treat the results as a guide.

## Languages

The page starts in your browser's language if it can. The phrases and [translations](src/i18n) were machine translated, so corrections from native speakers are very welcome.

## Contributing

Pull requests are welcomed on GitHub! To get started:

1. Install Git and Node.js
2. Clone the repository
3. Install dependencies with `npm install`
4. Run the app with `npm start`
5. Run `npm run test` to run tests
6. Build with `npm run build`

## Releases

Commits to the master branch are automatically published to GitHub Pages.

## Licence

[AGPL-3.0](LICENSE), except for the models and audio code, which are other people's work: see [NOTICES.md](public/NOTICES.md).
