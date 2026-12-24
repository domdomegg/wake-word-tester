import type {Translate} from '../i18n';
import type {Model} from '../lib/useListener';
import {Icon} from './Icon';

type Props = {model: Model; name: string; t: Translate};

/** Like a Home Assistant tile card: how often a model has woken, big enough to read from across the room, and how sure it is right now with a mark where it wakes. */
export const ModelTile = ({model, name, t}: Props) => (
	<li data-model={model.id} className={`card p-3 sm:p-4 flex flex-col transition-colors ${model.wokeAt ? 'bg-woke' : ''}`}>
		<div className='flex flex-col sm:flex-row gap-3'>
			<span className={`size-10 shrink-0 rounded-full grid place-items-center transition-colors ${model.wokeAt ? 'bg-[#43a047] text-white' : 'bg-chosen text-accent-text'}`}><Icon name='microphone' /></span>
			<div>
				<h2 className='text-base font-medium leading-snug'>{name}</h2>
				<p className='text-sm leading-snug text-muted'>{t(model.description, model.zip ? {file: model.zip} : {})}</p>
			</div>
		</div>
		<p className='mt-auto py-4 grid gap-1 text-center text-sm text-muted'>
			<span data-count className='text-7xl sm:text-8xl leading-none text-ink tabular-nums'>{model.count}</span>
			<span>{t('woke')}</span>
		</p>
		<div className='relative h-10 rounded-[10px] overflow-hidden bg-accent/20' aria-hidden>
			<div className='h-full bg-accent' style={{width: `${model.level * 100}%`}} />
			<div className='absolute inset-y-2 w-1 -ml-0.5 rounded-full bg-ink' style={{insetInlineStart: `${(model.detector.cutoff / 255) * 100}%`}} />
		</div>
	</li>
);
