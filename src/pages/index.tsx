import Head from 'next/head';
import {useEffect, useMemo, useState} from 'react';
import {Card} from '../components/Card';
import {ModelMeter} from '../components/ModelMeter';
import {Notice} from '../components/Notice';
import {OpenModel} from '../components/OpenModel';
import {createTranslate, languageOptions, pickLanguage} from '../i18n';
import {phrases} from '../i18n/phrases';
import {translations} from '../i18n/translations';
import {type Model, useListener} from '../lib/useListener';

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
			<header className='h-14 px-4 flex items-center text-xl bg-card border-b border-line'>{t('title')}</header>
			<main className='max-w-2xl mx-auto p-4 pb-12 grid grid-cols-[minmax(0,1fr)] gap-4'>
				<Card>
					<div className='flex justify-between items-center gap-3 text-muted'>
						<span>{t('say')}</span>
						<select
							aria-label={t('language')}
							className='min-h-11 max-w-[60%] px-3 text-base text-ink bg-card border border-line rounded-md'
							value={language}
							onChange={(event) => {
								setLanguage(event.target.value);
							}}
						>
							{languages.map(({code, name}) => <option key={code} value={code}>{name}</option>)}
						</select>
					</div>
					<h1 className={`grid gap-2 leading-tight ${wakeWords.length > 1 ? 'text-2xl' : 'text-3xl sm:text-[44px]'}`}>
						{(wakeWords.length ? wakeWords : ['Okay Nabu']).map((wakeWord) => (
							<span key={wakeWord}>“<bdi>{wakeWord}, </bdi><bdi lang={language}>{phrases[language]}</bdi>”</span>
						))}
					</h1>
					<p className='text-base text-muted'>{t('local')}</p>
					<div className='flex flex-wrap items-center gap-3'>
						{status === 'listening'
							? (
								<>
									<span className='listening'>{t('listening')}</span>
									<button type='button' className='button-quiet' onClick={stop}>{t('stop')}</button>
								</>
							)
							: <button type='button' className='button' disabled={status !== 'ready'} onClick={start}>{t('start')}</button>}
						{(status === 'listening' || models.some(({count}) => count > 0)) && <button type='button' className='link' onClick={resetCounts}>{t('reset')}</button>}
					</div>
					<div role='status' className='empty:hidden'>
						{status === 'starting' && <Notice tone='info'>{t('micAsk')}</Notice>}
						{problem && <Notice tone='error'>{t(problem)}</Notice>}
					</div>
					<ul className='grid gap-3'>
						{selected.map((model) => <ModelMeter key={model.id} model={model} name={nameOf(model)} t={t} />)}
					</ul>
					<p role='status' className='sr-only'>{latest && `${nameOf(latest)}: ${t('woke')} ${latest.count}`}</p>
				</Card>
				<Card title={t('choose')}>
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
				</Card>
				<Card title={t('home')}>
					<p>{beforeLink}<a className='link' href='https://github.com/domdomegg/wake-word-library'>Wake word library</a>{afterLink}</p>
					<p className='text-base text-muted'>{t('guide')}</p>
				</Card>
			</main>
		</>
	);
};

export default Home;
