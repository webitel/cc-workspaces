import { describe, expect, it } from 'vitest';

import {
	isExternalUrl,
	isSameOrigin,
	isSameOriginSettingsUrl,
	originOf,
} from '../url_utils';

const WORKSPACE = 'https://example.test/workspace/';

describe('isSameOriginSettingsUrl', () => {
	it.each([
		'https://example.test/settings',
		'https://example.test/settings/',
		'https://example.test/settings/ringtones?x=1',
	])('matches %s', (url) => {
		expect(isSameOriginSettingsUrl(url, WORKSPACE)).toBe(true);
	});

	it.each([
		'https://attacker.test/settings',
		'http://example.test/settings',
		'https://example.test:8443/settings',
		'https://example.test/settings-evil',
		'https://example.test/history',
		'/settings',
		'not a url',
	])('refuses %s', (url) => {
		expect(isSameOriginSettingsUrl(url, WORKSPACE)).toBe(false);
	});

	it('refuses when workspace url is not loaded', () => {
		expect(isSameOriginSettingsUrl('https://example.test/settings', '')).toBe(
			false,
		);
	});
});

describe('isSameOrigin', () => {
	it('matches same origin', () => {
		expect(isSameOrigin('https://example.test/admin', WORKSPACE)).toBe(true);
	});

	it.each([
		'https://attacker.test/workspace/',
		'https://example.test.attacker.test/',
		'file:///etc/passwd',
	])('refuses %s', (url) => {
		expect(isSameOrigin(url, WORKSPACE)).toBe(false);
	});
});

describe('isExternalUrl', () => {
	it.each([
		'https://example.test/workspace',
		'http://example.test/workspace',
		'mailto:agent@example.test',
		'tel:+380441234567',
	])('allows %s', (url) => {
		expect(isExternalUrl(url)).toBe(true);
	});

	it.each([
		'smb://attacker.test/share',
		'//example.test/workspace',
	])('refuses %s', (url) => {
		expect(isExternalUrl(url)).toBe(false);
	});
});

describe('originOf', () => {
	it('returns the origin of a web url', () => {
		expect(originOf('https://example.test/a/b?c=1')).toBe(
			'https://example.test',
		);
	});

	it.each([
		'smb://attacker.test/share',
		'not a url',
	])('returns null for %s', (url) => {
		expect(originOf(url)).toBeNull();
	});
});
