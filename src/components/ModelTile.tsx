import type {Translate} from '../i18n';
import type {Model} from '../lib/useListener';

type Props = {model: Model; name: string; t: Translate};

/** How often a model has woken, big enough to read from across the room, and how sure it is right now with a mark where it wakes. */
export const ModelTile = ({model, name, t}: Props) => (
	<li data-model={model.id} className={`rounded-2xl border border-line p-4 sm:p-6 flex flex-col transition-colors ${model.wokeAt ? 'bg-woke' : 'bg-card'}`}>
		<h2 className='font-medium leading-snug'>{name}</h2>
		<p className='text-base leading-snug text-muted'>{t(model.description, model.zip ? {file: model.zip} : {})}</p>
		<p className='mt-auto pt-4 grid gap-1 text-base text-muted'>
			<span>{t('woke')}</span>
			<span data-count className='text-7xl sm:text-8xl leading-none font-medium text-ink tabular-nums'>{model.count}</span>
		</p>
		<div className='relative mt-4 h-2 rounded-full bg-track' aria-hidden>
			<div className='h-full rounded-full bg-accent' style={{width: `${model.level * 100}%`}} />
			<div className='absolute -inset-y-1 w-0.5 bg-ink' style={{insetInlineStart: `${(model.detector.cutoff / 255) * 100}%`}} />
		</div>
	</li>
);
