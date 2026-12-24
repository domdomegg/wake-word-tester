import type {Translate} from '../i18n';
import type {Model} from '../lib/useListener';

type Props = {model: Model; name: string; t: Translate};

/** How sure a model is right now, with a mark where it wakes, and how often it has. */
export const ModelMeter = ({model, name, t}: Props) => (
	<li data-model={model.id} className={`rounded-xl border border-line px-4 pt-3 pb-4 transition-colors ${model.wokeAt ? 'bg-woke' : ''}`}>
		<div className='flex justify-between items-baseline gap-3 mb-3'>
			<div>
				<h3 className='font-medium'>{name}</h3>
				<p className='text-base text-muted'>{t(model.description, model.zip ? {file: model.zip} : {})}</p>
			</div>
			<p className='text-base text-muted whitespace-nowrap'>
				{t('woke')} <span data-count className='text-[28px] leading-none font-medium text-ink tabular-nums'>{model.count}</span>
			</p>
		</div>
		<div className='relative h-3 rounded-full bg-track' aria-hidden>
			<div className='h-full rounded-full bg-accent' style={{width: `${model.level * 100}%`}} />
			<div className='absolute -inset-y-1 w-0.5 bg-ink' style={{insetInlineStart: `${(model.detector.cutoff / 255) * 100}%`}} />
		</div>
	</li>
);
