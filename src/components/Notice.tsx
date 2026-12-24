import type {ReactNode} from 'react';

export const Notice = ({tone, children}: {tone: 'info' | 'error'; children: ReactNode}) => (
	<p className={`rounded-md px-4 py-3 text-base ${tone === 'error' ? 'bg-problem' : 'bg-chosen'}`}>{children}</p>
);
