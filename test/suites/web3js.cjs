// Loads blood-web3 into web3.js's own tests. In a checkout of github.com/solana-foundation/solana-web3.js:
//   NODE_ENV=test NODE_OPTIONS='--import tsx' npx mocha './test/**/*.test.ts' --require /path/to/this/file
// Add BLOOD_WEB3_CHECK=1 to compare every call as well.
const { createRequire } = require('node:module');

const theirs = createRequire(`${process.cwd()}/x.js`);
const web3 = theirs('./src');
theirs('bs58');
require.cache[require.resolve('bs58')] = require.cache[theirs.resolve('bs58')]; // one bs58 for both, as in an app
const { check, patch } = require('../../dist/index.cjs');

const parts = patch(web3);
if (Object.values(parts).includes(false)) throw new Error(`Not everything is on: ${JSON.stringify(parts)}`);
const reports = [];
if (process.env.BLOOD_WEB3_CHECK) check({ report: (one) => reports.push(one) });
process.on('exit', () => {
  console.log(`blood-web3 was on${process.env.BLOOD_WEB3_CHECK ? `, results that differ: ${JSON.stringify(reports)}` : ''}`);
  if (reports.length > 0) process.exitCode = 1;
});
