import type {TextKey} from '../i18n/translations';

/** Something wrong with a file someone chose, with the line that explains it. */
export class FileProblem extends Error {
	constructor(readonly key: TextKey & ('noModel' | 'password' | 'damaged' | 'tooBig' | 'badSettings' | 'notModel')) {
		super(key);
	}
}
