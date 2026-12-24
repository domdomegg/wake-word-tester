import {
	Html, Head, Main, NextScript,
} from 'next/document';

// Stops the page contacting any other server, so what the microphone hears can't leave it
const contentSecurityPolicy = [
	'default-src \'none\'',
	'script-src \'self\' \'unsafe-inline\' \'wasm-unsafe-eval\' blob:',
	'style-src \'self\' \'unsafe-inline\'',
	'img-src \'self\' data:',
	'font-src \'self\'',
	'connect-src \'self\'',
	'form-action \'none\'',
	'base-uri \'none\'',
].join('; ');

// Here rather than in the stylesheet, so the addresses are relative to the page
const fonts = [400, 500].map((weight) => `@font-face{font-family:Roboto;font-weight:${weight};font-display:swap;src:url(roboto-${weight}.woff2) format('woff2')}`).join('');

const Document = () => {
	return (
		<Html lang='en'>
			<Head>
				{process.env.NODE_ENV === 'production' && <meta httpEquiv='Content-Security-Policy' content={contentSecurityPolicy} />}
				<style dangerouslySetInnerHTML={{__html: fonts}} />
				<link rel='icon' href='data:,' />
			</Head>
			<body className='antialiased'>
				<Main />
				<NextScript />
			</body>
		</Html>
	);
};

export default Document;
