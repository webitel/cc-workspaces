import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import verifyPrebuild from '../verifyPrebuild';

const TAG = 'linux-x64';

const createPrebuilds = (content, checksummed = content) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prebuilds-'));
	const hash = createHash('sha256').update(checksummed).digest('hex');
	fs.mkdirSync(path.join(dir, TAG));
	fs.writeFileSync(path.join(dir, TAG, 'addon.node'), content);
	fs.writeFileSync(
		path.join(dir, 'SHA256SUMS'),
		`${hash}  ${TAG}/addon.node\n`,
	);
	return dir;
};

describe('verifyPrebuild', () => {
	it('accepts a file that matches its checksum', () => {
		expect(() => verifyPrebuild(TAG, createPrebuilds('one'))).not.toThrow();
	});

	it('rejects a file that differs from its checksum', () => {
		expect(() => verifyPrebuild(TAG, createPrebuilds('two', 'one'))).toThrow(
			'checksum mismatch',
		);
	});

	it('accepts the committed prebuilds', () => {
		for (const tag of [
			'darwin-arm64',
			'linux-x64',
			'win32-x64',
		]) {
			expect(() => verifyPrebuild(tag)).not.toThrow();
		}
	});
});
