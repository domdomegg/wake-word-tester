import Head from 'next/head';
import {useEffect, useMemo, useState} from 'react';
import {ModelTile} from '../components/ModelTile';
import {Notice} from '../components/Notice';
import {OpenModel} from '../components/OpenModel';
import {createTranslate, languageOptions, pickLanguage} from '../i18n';
import {phrases} from '../i18n/phrases';
import {type TextKey, translations} from '../i18n/translations';
import {type Model, type Status, useListener} from '../lib/useListener';

const statusText: Record<Status, TextKey> = {
	loading: 'local', ready: 'local', starting: 'micAsk', listening: 'listening',
};

const Home = () => {
	const [language, setLanguage] = useState('en');
	const t = useMemo(() => createTranslate(language), [language]);
	const [languages, setLanguages] = useState([{code: 'en', name: 'English'}]);
	const {
		models, status, problem, start, stop, toggle, resetCounts, add,
	} = useListener();

	useEffect(() => {
		// Not while building, as browsers can name languages differently
		setLanguages(languageOptions());
		setLanguage(pickLanguage(navigator.languages));
	}, []);

	useEffect(() => {
		document.documentElement.lang = language in translations ? language : 'en';
	}, [language]);

	const nameOf = ({name, nameKey}: Model) => nameKey ? t(nameKey) : name;
	const selected = models.filter((model) => model.selected);
	const wakeWords = [...new Set(selected.map(({wakeWord}) => wakeWord))];
	const latest = selected.filter(({wokeAt}) => wokeAt).sort((a, b) => b.wokeAt - a.wokeAt)[0];
	const [beforeLink, afterLink] = t('homeText').split('{link}');

	return (
		<>
			<Head>
				<title>{t('title')}</title>
				<meta name='description' content='Try wake words for Home Assistant in your browser, and see which one hears you best.' />
				<meta name='viewport' content='width=device-width, initial-scale=1, viewport-fit=cover' />
			</Head>
			<header className='h-16 px-4 sm:px-6 flex items-center justify-between gap-4 text-base text-muted'>
				<span>{t('title')}</span>
				<select
					aria-label={t('language')}
					className='min-h-11 max-w-[50%] px-2 rounded-md bg-page'
					value={language}
					onChange={(event) => {
						setLanguage(event.target.value);
					}}
				>
					{languages.map(({code, name}) => <option key={code} value={code}>{name}</option>)}
				</select>
			</header>
			<main className='max-w-3xl mx-auto px-4 pt-6 sm:pt-12 pb-16 grid grid-cols-[minmax(0,1fr)] gap-12'>
				<section className='grid grid-cols-[minmax(0,1fr)] justify-items-center gap-6 text-center'>
					<div className='grid gap-3'>
						<p className='text-xl text-muted'>{t('say')}</p>
						<h1 className={`grid gap-2 font-medium leading-tight tracking-tight text-balance ${wakeWords.length > 1 ? 'text-3xl sm:text-4xl' : 'text-[40px] sm:text-6xl'}`}>
							{(wakeWords.length ? wakeWords : ['Okay Nabu']).map((wakeWord) => (
								<span key={wakeWord}>“<bdi>{wakeWord}, </bdi><bdi lang={language}>{phrases[language]}</bdi>”</span>
							))}
						</h1>
					</div>
					{status === 'listening'
						? <button type='button' className='button-stop' onClick={stop}>{t('stop')}</button>
						: <button type='button' className='button' disabled={status !== 'ready'} onClick={start}>{t('start')}</button>}
					<div role='status' className='text-base text-muted'>
						{problem ? <Notice tone='error'>{t(problem)}</Notice> : <p>{t(statusText[status])}</p>}
					</div>
				</section>
				<section className='grid grid-cols-[minmax(0,1fr)] gap-2 -mb-6'>
					<ul className={`grid gap-3 sm:gap-4 ${selected.length > 1 ? 'grid-cols-2' : ''}`}>
						{selected.map((model) => <ModelTile key={model.id} model={model} name={nameOf(model)} t={t} />)}
					</ul>
					<p role='status' className='sr-only'>{latest && `${nameOf(latest)}: ${t('woke')} ${latest.count}`}</p>
					<button type='button' className={`link justify-self-center ${models.some(({count}) => count > 0) ? '' : 'invisible'}`} onClick={resetCounts}>{t('reset')}</button>
				</section>
				<section className='grid gap-4'>
					<h2 className='text-xl font-medium'>{t('choose')}</h2>
					<div className='flex flex-wrap gap-2'>
						{models.map((model) => (
							<button
								key={model.id}
								type='button'
								aria-pressed={model.selected}
								className='chip'
								onClick={() => {
									toggle(model.id);
								}}
							>
								{nameOf(model)}
							</button>
						))}
					</div>
					<OpenModel onOpen={add} t={t} />
				</section>
				<footer className='pt-6 border-t border-line grid gap-2 text-base text-muted'>
					<p>{beforeLink}<a className='link' href='https://github.com/domdomegg/wake-word-library'>Wake word library</a>{afterLink}</p>
					<p>{t('guide')}</p>
				</footer>
			</main>
		</>
	);
};

export default Home;
