import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { guardMainFrameNavigation, isSsoStartUrl } from '../navigation_guard';

const ORIGIN = 'https://example.test';
const WORKSPACE = `${ORIGIN}/workspace/`;
const LOGIN_PAGE = `${ORIGIN}/app/auth/?redirectTo=${encodeURIComponent(WORKSPACE)}`;

const ssoStart = (redirectUri = LOGIN_PAGE, base = `${ORIGIN}/api`) =>
	`${base}/login/xAdu3fgb5q89?redirect_uri=${encodeURIComponent(redirectUri)}`;

const setup = () => {
	const handlers = {};
	const loads = [];
	const webContents = {
		on: vi.fn((event, handler) => {
			handlers[event] = handler;
		}),
		loadURL: vi.fn(
			() =>
				new Promise((resolve, reject) => {
					loads.push({
						resolve,
						reject,
					});
				}),
		),
	};
	const onSsoStart = vi.fn();
	const onExternal = vi.fn();
	const guard = guardMainFrameNavigation(webContents, {
		onSsoStart,
		onExternal,
	});

	const go = (event, url, { isMainFrame = true } = {}) => {
		const details = {
			url,
			isMainFrame,
			preventDefault: vi.fn(),
		};
		handlers[event](details);
		return details.preventDefault;
	};

	return {
		guard,
		loads,
		onSsoStart,
		onExternal,
		webContents,
		navigate: (url, options) => go('will-navigate', url, options),
		redirect: (url, options) => go('will-redirect', url, options),
		commit: (url) => handlers['did-navigate']({}, url),
	};
};

const setupLoaded = () => {
	const context = setup();
	context.guard.loadServer(WORKSPACE);
	context.commit(WORKSPACE);
	return context;
};

beforeEach(() => {
	vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('isSsoStartUrl', () => {
	it.each([
		ssoStart(),
		ssoStart(LOGIN_PAGE, ORIGIN),
	])('matches %s', (url) => {
		expect(isSsoStartUrl(url, WORKSPACE)).toBe(true);
	});

	it.each([
		`${ORIGIN}/api/login/xAdu3fgb5q89`,
		`${ORIGIN}/api/login?redirect_uri=${encodeURIComponent(LOGIN_PAGE)}`,
		`${ORIGIN}/api/login/xAdu3fgb5q89/inspect?redirect_uri=${encodeURIComponent(LOGIN_PAGE)}`,
		ssoStart('https://other.test/'),
		ssoStart('/app/auth/'),
		ssoStart(LOGIN_PAGE, 'https://other.test/api'),
	])('refuses %s', (url) => {
		expect(isSsoStartUrl(url, WORKSPACE)).toBe(false);
	});
});

describe('guardMainFrameNavigation', () => {
	it('lets the main frame stay on its own origin', () => {
		const { navigate, redirect } = setupLoaded();

		expect(navigate(`${ORIGIN}/other/page`)).not.toHaveBeenCalled();
		expect(redirect(`${ORIGIN}/other/page`)).not.toHaveBeenCalled();
	});

	it('blocks the main frame from leaving its origin', () => {
		const { navigate, redirect } = setupLoaded();

		expect(navigate('https://other.test/')).toHaveBeenCalled();
		expect(redirect('https://other.test/')).toHaveBeenCalled();
	});

	it.each([
		'https://other.test/page',
		'mailto:someone@example.test',
		'tel:+123',
	])('opens a blocked link %s outside the app', (url) => {
		const { navigate, onExternal } = setupLoaded();

		expect(navigate(url)).toHaveBeenCalled();
		expect(onExternal).toHaveBeenCalledWith(url);
	});

	it.each([
		'file:///etc/hosts',
		'smb://host/share',
		'about:blank',
	])('blocks %s without opening it outside', (url) => {
		const { navigate, onExternal } = setupLoaded();

		expect(navigate(url)).toHaveBeenCalled();
		expect(onExternal).not.toHaveBeenCalled();
	});

	it('does not open a link of its own origin outside', () => {
		const { navigate, onExternal } = setupLoaded();

		navigate(`${ORIGIN}/workspace/chat`);

		expect(onExternal).not.toHaveBeenCalled();
	});

	it('does not open a blocked redirect outside', () => {
		const { redirect, onExternal } = setupLoaded();

		expect(redirect('https://other.test/page')).toHaveBeenCalled();
		expect(onExternal).not.toHaveBeenCalled();
	});

	it('does not open links of a local page outside', () => {
		const { navigate, commit, onExternal } = setupLoaded();
		commit('file:///app/error.html');

		expect(navigate('https://other.test/page')).toHaveBeenCalled();
		expect(onExternal).not.toHaveBeenCalled();
	});

	it('lets an iframe go to another origin', () => {
		const { navigate, redirect } = setupLoaded();
		const options = {
			isMainFrame: false,
		};

		expect(navigate('https://kb.example.org/', options)).not.toHaveBeenCalled();
		expect(redirect('https://kb.example.org/', options)).not.toHaveBeenCalled();
	});

	it('hands the SSO start over instead of navigating', () => {
		const { navigate, onSsoStart } = setupLoaded();

		expect(navigate(ssoStart())).toHaveBeenCalled();
		expect(onSsoStart).toHaveBeenCalledExactlyOnceWith(ssoStart());
	});

	it('does not hand over a blocked navigation', () => {
		const { navigate, onSsoStart } = setupLoaded();

		navigate(ssoStart(LOGIN_PAGE, 'https://other.test/api'));

		expect(onSsoStart).not.toHaveBeenCalled();
	});

	it('takes the origin the first load was redirected to', () => {
		const { guard, navigate, redirect, commit } = setup();

		guard.loadServer('http://example.test/workspace/');
		expect(redirect(WORKSPACE)).not.toHaveBeenCalled();
		commit(WORKSPACE);

		expect(navigate(LOGIN_PAGE)).not.toHaveBeenCalled();
		expect(navigate('http://example.test/')).toHaveBeenCalled();
		expect(redirect('http://example.test/')).toHaveBeenCalled();
	});

	it('refuses a first load redirect to a non-web url', () => {
		const { guard, redirect } = setup();

		guard.loadServer(WORKSPACE);

		expect(redirect('smb://other.test/share')).toHaveBeenCalled();
	});

	it('follows a changed server', () => {
		const { guard, navigate, commit } = setupLoaded();

		guard.loadServer('https://new.example.test/workspace/');
		commit('https://new.example.test/workspace/');

		expect(navigate('https://new.example.test/page')).not.toHaveBeenCalled();
		expect(navigate(`${ORIGIN}/page`)).toHaveBeenCalled();
	});

	it('keeps the current origin when the new server fails to load', async () => {
		const { guard, loads, navigate, redirect } = setupLoaded();

		const load = guard.loadServer('https://new.example.test/workspace/');
		loads[1].reject(new Error('ERR_NAME_NOT_RESOLVED'));
		await expect(load).rejects.toThrow('ERR_NAME_NOT_RESOLVED');

		expect(navigate(`${ORIGIN}/page`)).not.toHaveBeenCalled();
		expect(redirect('https://other.test/')).toHaveBeenCalled();
	});

	it('keeps accepting redirects of a newer load when an older one is aborted', async () => {
		const { guard, loads, redirect } = setup();

		const first = guard.loadServer('http://example.test/');
		guard.loadServer('http://new.example.test/');
		loads[0].reject(new Error('ERR_ABORTED'));
		await expect(first).rejects.toThrow('ERR_ABORTED');

		expect(redirect('https://new.example.test/')).not.toHaveBeenCalled();
	});

	it('blocks everything on a local page', () => {
		const { navigate, commit } = setupLoaded();

		commit('file:///opt/webitel/err-message/index.html');

		expect(navigate('file:///etc/hosts')).toHaveBeenCalled();
		expect(navigate(WORKSPACE)).toHaveBeenCalled();
	});
});
