const BASE_ORIGIN = 'http://relative.invalid';

export const assertRelativeApiPath = (path?: string): void => {
	if (new URL(`${path}`, `${BASE_ORIGIN}/`).origin !== BASE_ORIGIN) {
		throw new Error('Form source path must be relative');
	}
};
