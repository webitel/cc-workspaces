const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PREBUILDS_DIR = path.join(__dirname, 'prebuilds');

module.exports = function verifyPrebuild(tag, prebuildsDir = PREBUILDS_DIR) {
	const checksums = new Map(
		fs
			.readFileSync(path.join(prebuildsDir, 'SHA256SUMS'), 'utf-8')
			.split('\n')
			.filter(Boolean)
			.map((line) => {
				const [hash, file] = line.trim().split(/\s+/);
				return [
					file,
					hash,
				];
			}),
	);

	const files = fs
		.readdirSync(path.join(prebuildsDir, tag))
		.filter((file) => file.endsWith('.node'));

	for (const file of files) {
		const actual = createHash('sha256')
			.update(fs.readFileSync(path.join(prebuildsDir, tag, file)))
			.digest('hex');

		if (checksums.get(`${tag}/${file}`) !== actual) {
			throw new Error(`[electron-sip] checksum mismatch for ${tag}/${file}`);
		}
	}
};
