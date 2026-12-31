// Gives the app its next version number and today's date (data/version.js):
//   node tools/version.js
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '../data/version.js');
const { VERSION } = require(file);
const date = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Warsaw' }).format(new Date());
const text = fs.readFileSync(file, 'utf8').replace(/const VERSION = .*;/, `const VERSION = { number: ${VERSION.number + 1}, date: '${date}' };`);
fs.writeFileSync(file, text);
console.log(VERSION.number + 1, date);
