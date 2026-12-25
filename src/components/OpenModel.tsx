import {useRef, useState} from 'react';
import type {Translate} from '../i18n';
import {type OpenedModel, openModels} from '../lib/openModel';
import {Notice} from './Notice';

type Props = {onOpen: (models: OpenedModel[]) => void; t: Translate};
type Problems = Awaited<ReturnType<typeof openModels>>['problems'];

export const OpenModel = ({onOpen, t}: Props) => {
	const input = useRef<HTMLInputElement>(null);
	const [problems, setProblems] = useState<Problems>([]);

	const open = async (files: File[]) => {
		const result = await openModels(files);
		setProblems(result.problems);
		onOpen(result.opened);
	};

	return (
		<>
			<p className='text-base text-muted'>
				<button type='button' className='link' onClick={() => input.current?.click()}>{t('open')}</button>
				<br />
				{t('openHelp')}
			</p>
			<p className='text-base'><a className='link' href='https://adamjones.me/wake-word-recorder/'>{t('make')}</a></p>
			<div role='status' className='grid gap-2 empty:hidden'>
				{problems.map(({file, problem}) => (
					<Notice key={file} tone='error'>{t('cantOpen', {file})} {t(problem.key)}</Notice>
				))}
			</div>
			<input
				ref={input}
				type='file'
				accept='.zip,.tflite,.json'
				multiple
				hidden
				onChange={(event) => {
					const files = [...event.target.files ?? []];
					// So choosing the same file again still counts as a change
					event.target.value = '';
					void open(files);
				}}
			/>
		</>
	);
};
