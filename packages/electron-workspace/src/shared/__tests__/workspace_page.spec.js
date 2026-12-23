import { describe, expect, it } from 'vitest';

import {
	isWorkspacePage,
	readWorkspaceUrl,
	workspaceUrlArgument,
} from '../workspace_page';

describe('workspace url argument', () => {
	it('is read back from the process arguments', () => {
		const url = 'https://example.test/workspace/?a=1';

		expect(
			readWorkspaceUrl([
				'electron',
				workspaceUrlArgument(url),
			]),
		).toBe(url);
	});

	it('is undefined when it was not passed', () => {
		expect(
			readWorkspaceUrl([
				'electron',
			]),
		).toBeUndefined();
	});
});

describe('isWorkspacePage', () => {
	it.each([
		[
			'https://example.test/other',
			'https://example.test/workspace',
			true,
		],
		[
			'https://example.test/workspace',
			'http://example.test/workspace',
			true,
		],
		[
			'http://example.test/workspace',
			'https://example.test/workspace',
			false,
		],
		[
			'https://other.test/workspace',
			'https://example.test/workspace',
			false,
		],
		[
			'https://example.test:8443/workspace',
			'https://example.test/workspace',
			false,
		],
		[
			'file:///index.html',
			'file:///index.html',
			false,
		],
		[
			'https://example.test/workspace',
			undefined,
			false,
		],
	])('page %s with workspace %s: %s', (page, workspace, expected) => {
		expect(isWorkspacePage(page, workspace)).toBe(expected);
	});
});
