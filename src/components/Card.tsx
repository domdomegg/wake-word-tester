import type {ReactNode} from 'react';

export const Card = ({title, children}: {title?: string; children: ReactNode}) => (
	<section className='rounded-xl border border-line bg-card p-6 grid grid-cols-[minmax(0,1fr)] gap-4'>
		{title && <h2 className='text-[22px] leading-tight'>{title}</h2>}
		{children}
	</section>
);
